// Install current artifacts without copying the repository or selecting stale installers.
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { execFileSync, spawn } from "node:child_process";
const output = path.resolve(process.env.HARMONIA_PACKAGE_DIR || "release");
const files = await fs.readdir(output);
const run = (command, args, env = process.env) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", env });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(Error(`${command} exited ${code}`)),
    );
  });
const pick = (extension) => {
  const matches = files.filter((f) => f.endsWith(extension));
  if (matches.length !== 1)
    throw Error(
      `Expected exactly one current ${extension} in ${output}; found ${matches.length}`,
    );
  return path.join(output, matches[0]);
};
const temporary = await fs.mkdtemp(path.join(os.tmpdir(), "harmonia-installed-"));
// It starts, a piece can be practised, it is heard and a piano is found.
const LAUNCH = ["welcome", "practice guided", "listening"];
// What can change from one system to another: windows, files, keys kept by the
// system, MIDI, microphone, sound and the clock it is judged against.
const SYSTEM = [...LAUNCH, "in time well", "piano", "microphone", "latency", "import and backup", "profiles", "sections", "ai without a vault", "news and donations", "look es light 1440", "stage", "pencil", "improvise"];
// HARMONIA_PACKAGED_PRIMARY: what the primary package of each platform (DMG,
// NSIS, AppImage) runs. "system" on pull requests, where Linux machines share
// every flow; "launch" on releases, whose code has already passed; unset, all.
const primary = { launch: [...LAUNCH, "piano"], system: SYSTEM }[process.env.HARMONIA_PACKAGED_PRIMARY] ?? [];
const done = primary.length ? `${process.env.HARMONIA_PACKAGED_PRIMARY} flows` : "all desktop flows";
const exercise = (executable, flows = primary) =>
  run(process.execPath, ["scripts/e2e.mjs", ...flows], {
    ...process.env,
    HARMONIA_E2E_EXECUTABLE: executable,
  });
// HARMONIA_PACKAGED_SMOKE=1: the other formats carry the same files and only
// need to start and work. Unset, every format runs every flow (CI started by
// hand, or this script run locally).
const smoke = process.env.HARMONIA_PACKAGED_SMOKE === "1";
const verifyPackage = async (executable, label) => {
  if (smoke) {
    await exercise(executable, LAUNCH);
    evidence.push(`${label}: launch check`);
  } else {
    await exercise(executable);
    evidence.push(`${label}: all desktop flows`);
  }
};
/** Whether the DMG is still mounted, checking the resolved mountpoint too. */
const mounted = async (mount) => {
  const paths = [mount, await fs.realpath(mount).catch(() => null)];
  let listing = "";
  try {
    listing = execFileSync("mount", { encoding: "utf8" });
  } catch {
    return false;
  }
  return paths.some((p) => p && listing.includes(` on ${p} (`));
};
/** The volume can stay busy for a moment while the app's processes exit. */
const detach = async (mount) => {
  for (let attempt = 1; attempt <= 5; attempt++) {
    if (!(await mounted(mount))) return;
    try {
      await run("hdiutil", ["detach", mount]);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
  if (await mounted(mount)) await run("hdiutil", ["detach", "-force", mount]);
};
const evidence = [];
if (process.platform === "darwin") {
  const mount = path.join(temporary, "dmg");
  await fs.mkdir(mount);
  await run("hdiutil", [
    "attach",
    "-readonly",
    "-nobrowse",
    "-mountpoint",
    mount,
    pick(".dmg"),
  ]);
  try {
    await exercise(
      path.join(mount, "Nodus Harmonia.app", "Contents", "MacOS", "Nodus Harmonia"),
    );
    evidence.push(`DMG mounted read-only: ${done}`);
  } finally {
    await detach(mount);
  }
  const zip = path.join(temporary, "zip");
  await fs.mkdir(zip);
  await run("ditto", ["-x", "-k", pick(".zip"), zip]);
  await verifyPackage(
    path.join(zip, "Nodus Harmonia.app", "Contents", "MacOS", "Nodus Harmonia"),
    "ZIP extracted",
  );
} else if (process.platform === "win32") {
  const installed = path.join(temporary, "installed");
  await run(pick(".exe"), ["/S", "/D=" + installed]);
  await exercise(path.join(installed, "Nodus Harmonia.exe"));
  evidence.push(`NSIS installed: ${done}`);
} else {
  const appImage = pick(".AppImage"),
    extract = path.join(temporary, "appimage");
  await fs.mkdir(extract);
  await fs.chmod(appImage, 0o755);
  await new Promise((resolve, reject) => {
    const child = spawn(appImage, ["--appimage-extract"], {
      cwd: extract,
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("exit", (c) =>
      c === 0 ? resolve() : reject(Error("AppImage extraction failed")),
    );
  });
  await exercise(path.join(extract, "squashfs-root", "AppRun"));
  evidence.push(`AppImage extracted: ${done}`);
  await run("sudo", ["apt-get", "install", "-y", pick(".deb")]);
  await verifyPackage("/opt/Nodus Harmonia/nodus-harmonia", "DEB installed");
  const rpm = path.join(temporary, "rpm");
  await fs.mkdir(rpm);
  await new Promise((resolve, reject) => {
    const source = spawn("rpm2cpio", [pick(".rpm")], {
        stdio: ["ignore", "pipe", "inherit"],
      }),
      unpack = spawn("cpio", ["-idmu"], {
        cwd: rpm,
        stdio: ["pipe", "inherit", "inherit"],
      });
    source.stdout.pipe(unpack.stdin);
    source.on("error", reject);
    unpack.on("error", reject);
    let sourceCode = null,
      unpackCode = null;
    const check = () => {
      if (sourceCode !== null && unpackCode !== null)
        sourceCode === 0 && unpackCode === 0
          ? resolve()
          : reject(Error("RPM extraction failed"));
    };
    source.on("exit", (code) => {
      sourceCode = code ?? 1;
      check();
    });
    unpack.on("exit", (code) => {
      unpackCode = code ?? 1;
      check();
    });
  });
  await verifyPackage(path.join(rpm, "opt", "Nodus Harmonia", "nodus-harmonia"), "RPM extracted on Ubuntu host");
}
await fs.mkdir("test-results", { recursive: true });
await fs.writeFile(
  "test-results/packaged-native.json",
  JSON.stringify(
    {
      platform: process.platform,
      arch: process.arch,
      evidence,
      unsigned: true,
    },
    null,
    2,
  ),
);
