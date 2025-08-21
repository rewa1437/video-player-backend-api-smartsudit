// server.js
import fs from "fs";
import path from "path";
import express from "express";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3050;
const VIDEO_ROOT = path.resolve(__dirname, "data", "videos");

/**
 * GET /api/video/:id  -> อ่านไฟล์ data/videos/:id.mp4
 * ตัวอย่าง: /api/video/12345  => data/videos/12345.mp4
 */
app.get("/api/video/:id", (req, res) => {
  const { id } = req.params;
  const filePath = path.resolve(VIDEO_ROOT, `${id}.mp4`);

  if (!fs.existsSync(filePath)) return res.sendStatus(404);

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Type", "video/mp4");

  if (!range) {
    // ไม่ส่ง Range มาก็ส่งทั้งไฟล์
    res.status(200);
    res.setHeader("Content-Length", fileSize);
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  // Range: "bytes=start-end"
  const prefix = "bytes=";
  if (!range.startsWith(prefix)) return res.status(416).end();

  let [startStr, endStr] = range.slice(prefix.length).split("-");
  let start = parseInt(startStr, 10);
  let end = endStr ? parseInt(endStr, 10) : fileSize - 1;

  if (Number.isNaN(start) || start < 0 || start >= fileSize) start = 0;
  if (Number.isNaN(end) || end >= fileSize) end = fileSize - 1;
  if (end < start) end = start;

  const chunkSize = end - start + 1;
  res.status(206);
  res.setHeader("Content-Range", `bytes ${start}-${end}/${fileSize}`);
  res.setHeader("Content-Length", chunkSize);

  const stream = fs.createReadStream(filePath, { start, end });
  stream.on("error", () => !res.headersSent && res.sendStatus(500));
  stream.pipe(res);
});

app.listen(PORT, () => {
  console.log(`Video API running at http://localhost:${PORT}`);
  console.log(`Serving videos from: ${VIDEO_ROOT}`);
});
