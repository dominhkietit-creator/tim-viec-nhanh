import io
import json
import os
import re
import subprocess
import sys
import tempfile
from pypdf import PdfReader

try:
    from PIL import Image
except Exception:
    Image = None


def sanitize_text(raw: str) -> str:
    text = raw.replace("\x00", "")
    text = re.sub(r"[^\S\r\n]+", " ", text)
    text = re.sub(r"\r\n?", "\n", text)
    lines = [line.strip() for line in text.split("\n") if line.strip()]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def is_readable_human_text(text: str) -> bool:
    if not text or len(text) < 20:
        return False
    if re.search(r"\b(endobj|endstream|xref|FlateDecode|FontDescriptor|MediaBox|ASCII85Decode)\b", text):
        return False

    # Reject ASCII85 / Base64 / binary symbol soup
    tokens = text.split()
    if len(tokens) < 4:
        return False

    avg_token_len = sum(len(t) for t in tokens) / len(tokens)
    if avg_token_len > 18:
        return False

    whitespace_ratio = len(re.findall(r"\s", text)) / len(text)
    if whitespace_ratio < 0.07:
        return False

    # Count tokens containing strange encoding characters mixed with letters
    garbled = 0
    for tok in tokens:
        if re.search(r"[`^~$<>\\\[\]{}|]", tok):
            garbled += 1
        elif len(tok) > 12 and re.search(r"[A-Za-z]", tok) and re.search(r"[!@#$%^&*+=;?,]", tok) and "@" not in tok and "http" not in tok.lower():
            garbled += 1

    if garbled / len(tokens) > 0.12:
        return False

    letters = sum(1 for ch in text if ch.isalpha())
    if letters / len(text) < 0.40:
        return False

    return True


def run_windows_ocr(image_paths: list[str]) -> str:
    if os.name != "nt" or not image_paths:
        return ""
    ps_script = r"""
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.StorageFile, Windows.Foundation, ContentType=WindowsRuntime] | Out-Null

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  return $netTask.Result
}

$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if (-not $engine) {
  $lang = [Windows.Globalization.Language]::new('en-US')
  $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
}

$allText = New-Object System.Collections.Generic.List[string]
foreach ($imgPath in $args) {
  $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($imgPath)) ([Windows.Storage.StorageFile])
  $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $ocrRes = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
  foreach ($line in $ocrRes.Lines) {
    $allText.Add($line.Text)
  }
  $stream.Dispose()
}
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Write-Output ($allText -join "`n")
"""
    with tempfile.NamedTemporaryFile("w", suffix=".ps1", delete=False, encoding="utf-8") as tf:
        tf.write(ps_script)
        ps_path = tf.name
    try:
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps_path, *image_paths],
            capture_output=True,
            timeout=25,
        )
        if proc.returncode == 0 and proc.stdout:
            return sanitize_text(proc.stdout.decode("utf-8", errors="ignore"))
        return ""
    except Exception:
        return ""
    finally:
        try:
            os.remove(ps_path)
        except OSError:
            pass


def main():
    raw_bytes = sys.stdin.buffer.read()
    if len(raw_bytes) < 5 or raw_bytes[:5] != b"%PDF-":
        print(json.dumps({"ok": False, "error": "Tệp không đúng định dạng PDF hợp lệ (thiếu tiêu đề %PDF-)."}, ensure_ascii=False))
        return

    try:
        reader = PdfReader(io.BytesIO(raw_bytes))
    except Exception:
        print(json.dumps({"ok": False, "error": "Không thể mở tệp PDF (tệp có thể bị hỏng hoặc sai cấu trúc)."}, ensure_ascii=False))
        return

    if reader.is_encrypted:
        print(json.dumps({"ok": False, "error": "Tệp PDF đang được bảo vệ bằng mật khẩu. Vui lòng bỏ khóa PDF rồi tải lên lại."}, ensure_ascii=False))
        return

    # 1. Try normal text extraction via pypdf
    pages_text = []
    for page in reader.pages[:10]:
        try:
            t = page.extract_text() or ""
            if t.strip():
                pages_text.append(t)
        except Exception:
            pass

    cleaned = sanitize_text("\n".join(pages_text))
    if is_readable_human_text(cleaned):
        print(json.dumps({"ok": True, "method": "PYPDF-TEXT", "isOcr": False, "text": cleaned[:18000]}, ensure_ascii=False))
        return

    # 2. Image-based / scanned PDF -> extract embedded page images and run Windows Native OCR
    if Image is not None:
        temp_dir = tempfile.mkdtemp(prefix="tvn_ocr_")
        img_paths = []
        try:
            for p_idx, page in enumerate(reader.pages[:4]):
                try:
                    images = list(page.images)
                except Exception:
                    images = []
                for i_idx, img_file in enumerate(images[:6]):
                    try:
                        pil_img = Image.open(io.BytesIO(img_file.data))
                        w, h = pil_img.size
                        # Skip tiny decorative icons/avatars; keep document/content images
                        if w < 220 or h < 220:
                            continue
                        out_path = os.path.join(temp_dir, f"p{p_idx}_{i_idx}.png")
                        pil_img.convert("RGB").save(out_path, format="PNG")
                        img_paths.append(out_path)
                    except Exception:
                        continue

            if img_paths:
                ocr_text = run_windows_ocr(img_paths)
                if is_readable_human_text(ocr_text):
                    print(json.dumps({"ok": True, "method": "WINDOWS-OCR", "isOcr": True, "text": ocr_text[:18000]}, ensure_ascii=False))
                    return
        finally:
            for p in img_paths:
                try:
                    os.remove(p)
                except OSError:
                    pass
            try:
                os.rmdir(temp_dir)
            except OSError:
                pass

    print(
        json.dumps(
            {
                "ok": False,
                "needsOcr": True,
                "error": "Tệp PDF này là ảnh scan hoặc font bị mã hóa nên không thể trích xuất văn bản đọc được. Vui lòng xuất CV PDF dạng văn bản (từ Word/Google Docs) hoặc dán trực tiếp nội dung CV vào ô bên dưới.",
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
