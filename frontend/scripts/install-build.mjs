import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
const original = root + "web/index.html";
const classic = root + "web/classic.html";
if (!existsSync(classic)) {
  const content = readFileSync(original, "utf8");
  if (!content.includes('id="accountFilter"'))
    throw new Error(
      "A versão clássica precisa ser preservada antes de instalar o dashboard.",
    );
  writeFileSync(
    classic,
    content.replace(
      'class="workspace-body"',
      'class="workspace-body legacy-body"',
    ),
  );
}
copyFileSync(root + "web/dashboard/index.html", original);
console.log(
  "Dashboard instalado em web/index.html. BI clássico preservado em web/classic.html.",
);
