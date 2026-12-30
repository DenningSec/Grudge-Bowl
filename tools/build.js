// node tools/build.js
// Bundles src/ into Grudge-Bowl.html, one file that runs offline, stamped with the number in VERSION.
// Also lays out the download folder in dist/Grudge-Bowl-v<version>/.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), src = path.join(root, "src");
const read = f => fs.readFileSync(path.join(src, f), "utf8");

const version = fs.readFileSync(path.join(root, "VERSION"), "utf8").trim();
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error("VERSION is not a valid version number: " + version);

const inline = code => "<script>\n" + code.replace(/<\/script/gi, "<\\/script") + "\n</script>";
let count = 0;
let html = read("index.html").replace(/<script src="([^"]+)"[^>]*><\/script>/g, (tag, file) => {
  if (/^https?:/.test(file)) throw new Error("index.html loads a script from the network: " + file);
  count++;
  // The page loads one mascot file per fighter on demand. The single file has to carry all of them.
  const extra = file === "mascot-clips.js"
    ? fs.readdirSync(path.join(src, "mascots")).filter(f => f.endsWith(".js")).sort().map(f => "\n" + inline(read("mascots/" + f))).join("")
    : "";
  return inline(read(file)) + extra;
});

const mark = '<span id="version">Development build</span>';
if (!html.includes(mark)) throw new Error("version marker not found in index.html");
html = html.replace(mark, () => `<span id="version">v${version}</span>`);

const out = path.join(root, "dist", "Grudge-Bowl-v" + version);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(root, "Grudge-Bowl.html"), html);
fs.writeFileSync(path.join(out, "Grudge-Bowl.html"), html);
for (const f of ["LICENSE", "THIRD_PARTY_NOTICES.md", "CHANGELOG.md"]) fs.copyFileSync(path.join(root, f), path.join(out, f));
fs.cpSync(path.join(root, "licenses"), path.join(out, "licenses"), { recursive: true });
fs.writeFileSync(path.join(out, "README.txt"), `GRUDGE BOWL v${version}

1. Unzip this folder first (on Windows: right-click > Extract All).
2. Double-click "Grudge-Bowl.html". It opens in your web browser.
   No login, no install and no internet needed.

If it runs slowly, open Settings and set Graphics quality to Medium or Low.

This is a parody class project. It is not affiliated with the NFL or any team.
`);
console.log(`v${version}: ${count} scripts, ${(html.length / 1048576).toFixed(1)} MB -> ${path.relative(root, out)}`);
