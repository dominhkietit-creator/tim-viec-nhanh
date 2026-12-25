import { execFile } from "node:child_process";
import path from "node:path";
import { inflateRawSync } from "node:zlib";

const MAX_BYTES = 8 * 1024 * 1024; // 8MB
const MAX_MULTIPART_BODY_BYTES = MAX_BYTES + 262_144; // 8MB file + 256KB multipart overhead
const MAX_DOCX_ENTRY_BYTES = 10 * 1024 * 1024; // 10MB per-entry decompression guard
const MAX_DOCX_INFLATE_BYTES = 10 * 1024 * 1024; // 10MB total decompression bomb guard
const MAX_ZIP_ENTRIES = 200;
const MAX_CONCURRENT_EXTRACTS = 2;
const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};
let activePdfExtracts = 0;

async function readBoundedRequestBody(request, maxBytes) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      if (request.signal?.aborted) {
        await reader.cancel().catch(() => {});
        const err = new Error("REQUEST_ABORTED");
        err.code = "REQUEST_ABORTED";
        throw err;
      }
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        const err = new Error("PAYLOAD_TOO_LARGE");
        err.code = "PAYLOAD_TOO_LARGE";
        throw err;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

function hasPdfMagic(buf) {
  return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
}

function hasZipMagic(buf) {
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
}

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

function extractPdfViaPython(buffer, signal) {
  return new Promise((resolve) => {
    const scriptPath = path.join(process.cwd(), "server", "extract-cv.py");
    const child = execFile(
      "python",
      [scriptPath],
      { encoding: "buffer", maxBuffer: 6 * 1024 * 1024, timeout: 30000, signal },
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
  let entries = 0;
  let totalInflated = 0;
  while (offset + 30 < buffer.length) {
    if (++entries > MAX_ZIP_ENTRIES) {
      return { ok: false, error: "Tệp DOCX có cấu trúc nén bất thường (quá nhiều thành phần)." };
    }
    if (buffer.readUInt32LE(offset) !== sig) break;
    const compression = buffer.readUInt16LE(offset + 8);
    const compSize = buffer.readUInt32LE(offset + 18);
    const uncompSize = buffer.readUInt32LE(offset + 22);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    if (uncompSize > MAX_DOCX_ENTRY_BYTES) {
      return { ok: false, error: "Dung lượng thành phần giải nén trong DOCX vượt giới hạn an toàn." };
    }
    if (offset + 30 + nameLen > buffer.length) break;
    const name = buffer.subarray(offset + 30, offset + 30 + nameLen).toString("utf8");
    const dataStart = offset + 30 + nameLen + extraLen;
    const dataEnd = dataStart + compSize;
    if (dataEnd > buffer.length || dataEnd <= offset) break;

    if (name === "word/document.xml" && compSize > 0 && dataEnd <= buffer.length) {
      const slice = buffer.subarray(dataStart, dataEnd);
      let xmlBuf;
      try {
        xmlBuf =
          compression === 8
            ? inflateRawSync(slice, { maxOutputLength: MAX_DOCX_INFLATE_BYTES })
            : compression === 0
            ? slice
            : Buffer.alloc(0);
      } catch {
        return { ok: false, error: "Dung lượng giải nén tệp DOCX vượt giới hạn an toàn hoặc cấu trúc nén bị lỗi." };
      }
      totalInflated += xmlBuf.length;
      if (xmlBuf.length > MAX_DOCX_ENTRY_BYTES || totalInflated > MAX_DOCX_INFLATE_BYTES) {
        return { ok: false, error: "Dung lượng giải nén tệp DOCX vượt giới hạn an toàn." };
      }
      const xml = xmlBuf.toString("utf8");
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
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BODY_BYTES) {
      return Response.json(
        { ok: false, error: "Dung lượng yêu cầu vượt quá giới hạn 8MB." },
        { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let formData;
    if (request.body && typeof request.body.getReader === "function") {
      let rawBody;
      try {
        rawBody = await readBoundedRequestBody(request, MAX_MULTIPART_BODY_BYTES);
      } catch (err) {
        if (err?.code === "PAYLOAD_TOO_LARGE") {
          return Response.json(
            { ok: false, error: "Dung lượng yêu cầu vượt quá giới hạn 8MB." },
            { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
        if (err?.code === "REQUEST_ABORTED") {
          return Response.json(
            { ok: false, error: "Yêu cầu trích xuất CV đã bị hủy." },
            { status: 499, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
        throw err;
      }
      const ct = request.headers.get("content-type") || "";
      try {
        formData = await new Request(request.url, {
          method: "POST",
          headers: ct ? { "content-type": ct } : {},
          body: rawBody,
        }).formData();
      } catch {
        return Response.json(
          { ok: false, error: "Dữ liệu tải lên (multipart/form-data) không hợp lệ." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
    } else {
      try {
        formData = await request.formData();
      } catch {
        return Response.json(
          { ok: false, error: "Dữ liệu tải lên (multipart/form-data) không hợp lệ." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
    }
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return Response.json(
        { ok: false, error: "Chưa nhận được tệp CV để trích xuất." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const fileName = file.name || "cv";
    if (file.size === 0) {
      return Response.json(
        { ok: false, error: "Tệp CV đang trống (0 byte)." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (file.size > MAX_BYTES) {
      return Response.json(
        { ok: false, error: "Dung lượng tệp vượt quá 8MB. Vui lòng chọn tệp gọn hơn." },
        { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    if (/\.txt$/i.test(fileName)) {
      const text = sanitizeExtractedText(buffer.toString("utf8"));
      if (!isReadableHumanText(text)) {
        return Response.json(
          { ok: false, error: "Tệp TXT quá ngắn hoặc không chứa văn bản hợp lệ." },
          { status: 422, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      return Response.json(
        {
          ok: true,
          fileName,
          size: file.size,
          method: "TXT-UTF8",
          isOcr: false,
          text: text.slice(0, 18000),
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (/\.pdf$/i.test(fileName)) {
      if (!hasPdfMagic(buffer)) {
        return Response.json(
          { ok: false, error: "Chữ ký tệp không khớp định dạng PDF hợp lệ." },
          { status: 422, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      if (activePdfExtracts >= MAX_CONCURRENT_EXTRACTS) {
        return Response.json(
          { ok: false, error: "Hệ thống đang xử lý nhiều tệp CV. Vui lòng thử lại sau ít giây." },
          { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      activePdfExtracts += 1;
      let extracted;
      try {
        extracted = await extractPdfViaPython(buffer, request.signal);
      } finally {
        activePdfExtracts = Math.max(0, activePdfExtracts - 1);
      }
      if (!extracted.ok) {
        return Response.json(extracted, { status: 422, headers: PRIVATE_NO_STORE_HEADERS });
      }
      return Response.json(
        {
          ok: true,
          fileName,
          size: file.size,
          method: extracted.method,
          isOcr: Boolean(extracted.isOcr),
          text: extracted.text,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (/\.docx$/i.test(fileName)) {
      if (!hasZipMagic(buffer)) {
        return Response.json(
          { ok: false, error: "Chữ ký tệp không khớp định dạng DOCX hợp lệ." },
          { status: 422, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const extracted = extractDocxBuffer(buffer);
      if (!extracted.ok) {
        return Response.json(extracted, { status: 422, headers: PRIVATE_NO_STORE_HEADERS });
      }
      return Response.json(
        {
          ok: true,
          fileName,
          size: file.size,
          method: extracted.method,
          isOcr: false,
          text: extracted.text,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    return Response.json(
      { ok: false, error: "Định dạng tệp chưa được hỗ trợ. Vui lòng tải lên PDF, DOCX hoặc TXT." },
      { status: 415, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Có lỗi khi xử lý tệp CV. Vui lòng thử lại hoặc dán nội dung trực tiếp." },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
