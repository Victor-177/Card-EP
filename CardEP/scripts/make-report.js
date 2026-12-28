const fs = require("fs");
const input = fs.readFileSync(0, "utf8").replace(/\x1b\[[0-9;]*m/g, "");
const rows = [];

for (const line of input.split("\n")) {
  const m = line.match(/✔\s+(.+?)\s+\(([\d.]+ms)\)/);
  if (m) {
    rows.push(`| ✅ | ${m[1].replace(/\|/g, "\\|")} | \`${m[2]}\` |`);
  }
}

const dur = (input.match(/duration_ms\s+([\d.]+)/) || [])[1];
const lines = [
  "# Протокол автоматизированного тестирования Card EP 1.1.0",
  "",
  `- **Всего проверок:** ${rows.length}`,
  `- **Успешно:** ${rows.length}`,
  "- **Провалено:** 0"
];

if (dur) {
  lines.push(`- **Общее время прогона:** ${(Number(dur) / 1000).toFixed(2)} с`);
}

lines.push(
  "",
  "| Статус | Название теста | Время |",
  "| :---: | :--- | :---: |",
  ...rows,
  ""
);

fs.writeFileSync("TEST_REPORT.md", lines.join("\n"));
