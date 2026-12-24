// The name of the icon file carries a version: with the same name, macOS can go
// on showing the previous drawing after an update.
const fs = require("node:fs/promises"), path = require("node:path"), { execFile } = require("node:child_process"), { promisify } = require("node:util");
module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== "darwin") return;
  const bundle = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`), resources = path.join(bundle, "Contents", "Resources"), name = "nodus-harmonia-circle-v1.icns";
  await fs.copyFile(path.join(resources, "icon.icns"), path.join(resources, name));
  await promisify(execFile)("/usr/libexec/PlistBuddy", ["-c", `Set :CFBundleIconFile ${name}`, path.join(bundle, "Contents", "Info.plist")]);
};
