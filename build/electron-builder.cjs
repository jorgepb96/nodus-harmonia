// Adapted from Nodus desktop targets; independent identifiers and resources.
module.exports = {
  appId: "app.nodus.harmonia",
  productName: "Nodus Harmonia",
  icon: "build/icon.png",
  // Without the version, as in Nodus Research: "releases/latest/download/…"
  // links in the README keep working from one version to the next.
  artifactName: "Nodus-Harmonia-${os}-${arch}.${ext}",
  directories: { output: "release" },
  files: ["dist/**/*", "dist-electron/*.cjs", "package.json", "!node_modules/{verovio,onnxruntime-web,onnxruntime-common,pdfjs-dist,react,react-dom,lucide-react,@fontsource-variable}/**"],
  afterPack: "scripts/after-pack.cjs",
  extraResources: [
    { from: "build/icon.png", to: "icons/icon.png" },
    { from: "build/icon-dark.png", to: "icons/icon-dark.png" },
    { from: "LICENSE", to: "legal/LICENSE" },
    { from: "THIRD_PARTY_NOTICES.md", to: "legal/THIRD_PARTY_NOTICES.md" },
    { from: "PRIVACY.md", to: "legal/PRIVACY.md" },
    { from: "SOURCE_CODE.md", to: "legal/SOURCE_CODE.md" },
    { from: "legal", to: "legal/dependencies" },
  ],
  mac: {
    // Local build, without a certificate. The release configuration signs and notarizes.
    identity: null,
    category: "public.app-category.education",
    extendInfo: { NSLocalNetworkUsageDescription: "Harmonia joins your progress with your own phone or tablet over your Wi-Fi, only if you link them.", NSBonjourServices: ["_nodusharmonia._tcp"], NSMicrophoneUsageDescription: "Harmonia listens to your acoustic piano to follow what you play. The sound never leaves this computer." },
    target: ["dmg", "zip"],
  },
  win: { target: [{ target: "nsis", arch: ["x64"] }] },
  nsis: { oneClick: false, allowToChangeInstallationDirectory: true, deleteAppDataOnUninstall: false },
  linux: {
    syncDesktopName: true,
    category: "Education",
    target: ["AppImage", "deb", "rpm"],
    maintainer: "Jorge Pérez Burgueño",
  },
  publish: {
    provider: "github",
    owner: "jorgepb96",
    repo: "nodus-harmonia",
    releaseType: "draft",
  },
};
