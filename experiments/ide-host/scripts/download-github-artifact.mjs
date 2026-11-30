import { createHash } from "node:crypto";
import { createWriteStream, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const [artifactId, expectedSizeRaw, expectedDigestRaw, outputPath] = process.argv.slice(2);
if (!/^\d+$/.test(artifactId ?? "")) throw new Error("A numeric GitHub Artifact ID is required");
const expectedSize = Number(expectedSizeRaw);
if (!Number.isSafeInteger(expectedSize) || expectedSize <= 0) throw new Error("A positive expected artifact size is required");
const expectedDigest = String(expectedDigestRaw ?? "").replace(/^sha256:/, "").toLowerCase();
if (!/^[a-f0-9]{64}$/.test(expectedDigest)) throw new Error("A SHA-256 artifact digest is required");
if (!outputPath) throw new Error("An output path is required");

const token = process.env.GITHUB_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
const apiBase = (process.env.GITHUB_API_URL ?? "https://api.github.com").replace(/\/$/, "");
if (!token || !repository) throw new Error("GITHUB_TOKEN and GITHUB_REPOSITORY are required");

const apiUrl = apiBase + "/repos/" + repository + "/actions/artifacts/" + artifactId + "/zip";
const destination = resolve(outputPath);
const partialPath = destination + ".partial";

async function downloadOnce() {
  const apiResponse = await fetch(apiUrl, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28"
    },
    redirect: "manual",
    signal: AbortSignal.timeout(30_000)
  });

  let response = apiResponse;
  if ([301, 302, 303, 307, 308].includes(apiResponse.status)) {
    const downloadUrl = apiResponse.headers.get("location");
    if (!downloadUrl) throw new Error("Artifact API returned HTTP " + apiResponse.status + " without a download URL");
    // Fetch the signed blob URL separately; the GitHub token is never sent to it.
    response = await fetch(downloadUrl, { signal: AbortSignal.timeout(300_000) });
  } else if (!apiResponse.ok) {
    const detail = (await apiResponse.text()).slice(0, 1000);
    throw new Error("Artifact API returned HTTP " + apiResponse.status + ": " + detail);
  }

  if (!response.ok || !response.body) {
    throw new Error("Artifact blob download failed with HTTP " + response.status);
  }

  mkdirSync(dirname(destination), { recursive: true });
  rmSync(partialPath, { force: true });
  const hash = createHash("sha256");
  const hashTransform = new Transform({
    transform(chunk, encoding, callback) {
      hash.update(chunk);
      callback(null, chunk);
    }
  });
  await pipeline(Readable.fromWeb(response.body), hashTransform, createWriteStream(partialPath));

  const actualSize = statSync(partialPath).size;
  const actualDigest = hash.digest("hex");
  if (actualSize !== expectedSize) {
    throw new Error("Artifact size mismatch: expected " + expectedSize + ", received " + actualSize);
  }
  if (actualDigest !== expectedDigest) {
    throw new Error("Artifact SHA-256 mismatch: expected " + expectedDigest + ", received " + actualDigest);
  }
  renameSync(partialPath, destination);
  return { artifactId, size: actualSize, sha256: actualDigest, path: destination };
}

let lastError;
let downloaded = false;
for (let attempt = 1; attempt <= 3; attempt++) {
  try {
    const result = await downloadOnce();
    console.log("STUDIO_GITHUB_ARTIFACT_DOWNLOAD_PASS", JSON.stringify({ ...result, attempt }));
    downloaded = true;
    break;
  } catch (error) {
    lastError = error;
    rmSync(partialPath, { force: true });
    console.error("Artifact " + artifactId + " download attempt " + attempt + "/3 failed: " + (error instanceof Error ? error.message : String(error)));
    if (attempt < 3) await new Promise(resolvePromise => setTimeout(resolvePromise, attempt * 1500));
  }
}
if (!downloaded) throw lastError;
