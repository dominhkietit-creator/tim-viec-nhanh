import { execFile } from "node:child_process";
import path from "node:path";
import { inflateRawSync } from "node:zlib";

const MAX_BYTES = 8 * 1024 * 1024; // 8MB

function sanitizeExtractedText(raw) {
  return raw
    .replace(/\u0000/g, "")
    .replace(/[^\S\r\n]+/g, " ")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isReadableHumanText(text) {
  if (!text || text.length < 20) return false;
  if (/\b(endobj|endstream|xref|FlateDecode|FontDescriptor|MediaBox|ASCII85Decode)\b/.test(text)) {
    return false;
  }

  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.length < 4) return false;

  const avgTokenLen = tokens.reduce((sum, t) => sum + t.length, 0) / tokens.length;
  if (avgTokenLen > 18) return false;

  const whitespaceCount = (text.match(/\s/g) || []).length;
  if (whitespaceCount / text.length < 0.07) return false;

  let garbled = 0;
  for (const tok of tokens) {
    if (/[`^~$<>\\[\]{}|]/.test(tok)) {
      garbled++;
    } else if (
      tok.length > 12 &&
      /[A-Za-z]/.test(tok) &&
      /[!@#$%^&*+=;?,]/.test(tok) &&
      !tok.includes("@") &&
      !tok.toLowerCase().includes("http")
    ) {
      garbled++;
    }
  }
  if (garbled / tokens.length > 0.12) return false;

  const letters = (text.match(/\p{L}/gu) || []).length;
  return letters / text.length >= 0.4;
}

function extractPdfViaPython(buffer) {
  return new Promise((resolve) => {
    const scriptPath = path.join(process.cwd(), "server", "extract-cv.py");
    const child = execFile(
      "python",
      [scriptPath],
      { encoding: "buffer", maxBuffer: 6 * 1024 * 1024, timeout: 30000 },
      (err, stdout) => {
        if (err || !stdout) {
          return resolve({
            ok: false,
            error:
              "Không thể đọc tệp PDF này. Vui lòng xuất lại PDF dạng văn bản hoặc dán nội dung CV trực tiếp.",
          });
        }
        try {
          const parsed = JSON.parse(stdout.toString("utf8"));
          if (parsed.ok && !isReadableHumanText(parsed.text)) {
            return resolve({
              ok: false,
              error:
                "Văn bản trích xuất từ PDF chứa ký tự mã hóa không đọc được. Vui lòng tải tệp PDF văn bản hợp lệ hoặc dán nội dung CV trực tiếp.",
            });
          }
          resolve(parsed);
        } catch {
          resolve({
            ok: false,
            error: "Lỗi đọc kết quả trích xuất PDF. Vui lòng thử lại hoặc dán nội dung trực tiếp.",
          });
        }
      }
    );
    child.stdin.on("error", () => {});
    child.stdin.end(buffer);
  });
}

function extractDocxBuffer(buffer) {
  const sig = 0x04034b50;
  let offset = 0;
  while (offset + 30 < buffer.length) {
    if (buffer.readUInt32LE(offset) !== sig) break;
    const compression = buffer.readUInt16LE(offset + 8);
    const compSize = buffer.readUInt32LE(offset + 18);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 30, offset + 30 + nameLen).toString("utf8");
    const dataStart = offset + 30 + nameLen + extraLen;
    const dataEnd = dataStart + compSize;

    if (name === "word/document.xml" && compSize > 0 && dataEnd <= buffer.length) {
      const slice = buffer.subarray(dataStart, dataEnd);
      const xml =
        compression === 8
          ? inflateRawSync(slice).toString("utf8")
          : compression === 0
          ? slice.toString("utf8")
          : "";
      const text = sanitizeExtractedText(
        xml
          .replace(/<\/w:p>/g, "\n")
          .replace(/<w:tab\/>/g, " ")
          .replace(/<[^>]+>/g, "")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'")
      );
      if (isReadableHumanText(text)) {
        return { ok: true, text: text.slice(0, 18000), method: "DOCX-XML-EXTRACTOR", isOcr: false };
      }
      return { ok: false, error: "Tệp DOCX không chứa nội dung văn bản đọc được." };
    }

    if (compSize === 0) break;
    offset = dataEnd;
  }
  return {
    ok: false,
    error: "Không thể đọc cấu trúc tệp DOCX này. Hãy lưu lại dạng PDF văn bản hoặc TXT.",
  };
}

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return Response.json(
        { ok: false, error: "Chưa nhận được tệp CV để trích xuất." },
        { status: 400 }
      );
    }

    const fileName = file.name || "cv";
    if (file.size === 0) {
      return Response.json(
        { ok: false, error: "Tệp CV đang trống (0 byte)." },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return Response.json(
        { ok: false, error: "Dung lượng tệp vượt quá 8MB. Vui lòng chọn tệp gọn hơn." },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    if (/\.txt$/i.test(fileName)) {
      const text = sanitizeExtractedText(buffer.toString("utf8"));
      if (!isReadableHumanText(text)) {
        return Response.json(
          { ok: false, error: "Tệp TXT quá ngắn hoặc không chứa văn bản hợp lệ." },
          { status: 422 }
        );
      }
      return Response.json({
        ok: true,
        fileName,
        size: file.size,
        method: "TXT-UTF8",
        isOcr: false,
        text: text.slice(0, 18000),
      });
    }

    if (/\.pdf$/i.test(fileName)) {
      const extracted = await extractPdfViaPython(buffer);
      if (!extracted.ok) {
        return Response.json(extracted, { status: 422 });
      }
      return Response.json({
        ok: true,
        fileName,
        size: file.size,
        method: extracted.method,
        isOcr: Boolean(extracted.isOcr),
        text: extracted.text,
      });
    }

    if (/\.docx$/i.test(fileName)) {
      const extracted = extractDocxBuffer(buffer);
      if (!extracted.ok) {
        return Response.json(extracted, { status: 422 });
      }
      return Response.json({
        ok: true,
        fileName,
        size: file.size,
        method: extracted.method,
        isOcr: false,
        text: extracted.text,
      });
    }

    return Response.json(
      { ok: false, error: "Định dạng tệp chưa được hỗ trợ. Vui lòng tải lên PDF, DOCX hoặc TXT." },
      { status: 415 }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Có lỗi khi xử lý tệp CV. Vui lòng thử lại hoặc dán nội dung trực tiếp." },
      { status: 500 }
    );
  }
}
