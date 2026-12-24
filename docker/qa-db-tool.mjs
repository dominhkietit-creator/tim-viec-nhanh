import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const args = process.argv.slice(2);
const option = (name) => {
  const prefix = `--${name}=`;
  return args.find((item) => item.startsWith(prefix))?.slice(prefix.length);
};
const project = option("project") || "tvn-phase4-qa";
const database = option("database");
const targetDatabase = option("target-database");
const source = option("source");
const output = option("output");
const action = ["--backup", "--restore", "--inspect"].find((item) => args.includes(item));

if (project !== "tvn-phase4-qa" || !action) {
  throw new Error("Require --project=tvn-phase4-qa and one of --backup, --restore, --inspect.");
}
if (!database || !/^tvn_job_db(?:_[a-zA-Z0-9]+)*$/.test(database)
    && database !== "tvn_user_db") {
  throw new Error("Provide an explicit QA Job database name.");
}

function mysqlContainer() {
  try {
    const id = execFileSync("docker", [
      "ps", "-q",
      "--filter", `label=com.docker.compose.project=${project}`,
      "--filter", "label=com.docker.compose.service=mysql",
    ], { encoding: "utf8" }).trim().split(/\r?\n/)[0];
    if (!id) throw new Error("missing");
    return id;
  } catch {
    throw new Error("QA MySQL container is unavailable.");
  }
}

function readEnv() {
  return readFile(new URL("../.env", import.meta.url), "utf8").then((text) =>
    Object.fromEntries(text.split(/\r?\n/)
      .filter((line) => /^[A-Z_]+=/.test(line))
      .map((line) => {
        const separator = line.indexOf("=");
        return [line.slice(0, separator),
          line.slice(separator + 1).trim().replace(/^(['"])(.*)\1$/, "$2")];
      })));
}

function execute(container, command, argsList, input, rootPassword) {
  return execFileSync("docker", [
    "exec", "-i", "-e", "MYSQL_PWD", container, command, ...argsList,
  ], {
    input,
    encoding: "utf8",
    env: { ...process.env, MYSQL_PWD: rootPassword },
  });
}

function verifyDump(text, expectedDatabase) {
  const create = text.match(
      /CREATE DATABASE\s*(?:IF NOT EXISTS\s*)?(?:\/\*[^*]*\*\/\s*)?(?:`)?([a-zA-Z0-9_]+)(?:`)?/i);
  const use = text.match(/USE [`"]?([a-zA-Z0-9_]+)/i);
  if (create || use) {
    const names = new Set([create?.[1], use?.[1]].filter(Boolean));
    if (names.size !== 1 || !names.has(expectedDatabase)) {
      throw new Error("Dump database name does not match the requested QA database.");
    }
  } else {
    throw new Error("Dump does not identify its database name.");
  }
}

const env = await readEnv();
const rootPassword = env.MYSQL_ROOT_PASSWORD;
if (!rootPassword) throw new Error("MYSQL_ROOT_PASSWORD is missing.");
const container = mysqlContainer();

if (action === "--inspect") {
  const result = execute(container, "mysql", [
    "--protocol=TCP", "--host=127.0.0.1", "--user=root",
    "--database", database, "--batch", "--skip-column-names",
    "--execute",
    "SELECT DATABASE(); SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='application_cv_snapshots';",
  ], undefined, rootPassword);
  console.log(result.trim());
} else if (action === "--backup") {
  if (!output) throw new Error("Provide --output=<timestamped-file>.");
  try {
    await readFile(output);
    throw new Error("Backup output already exists.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const dump = execute(container, "mysqldump", [
    "--protocol=TCP", "--host=127.0.0.1", "--user=root",
    "--no-create-db", "--databases", database,
    "--single-transaction", "--routines", "--triggers",
  ], undefined, rootPassword);
  verifyDump(dump, database);
  await writeFile(output, dump, { flag: "wx" });
  const hash = createHash("sha256").update(dump).digest("hex");
  await writeFile(`${output}.sha256`, `${hash}  ${output}\n`, { flag: "wx" });
  console.log(`Backup written; SHA-256=${hash}`);
} else if (action === "--restore") {
  if (!source || !targetDatabase
      || !/^tvn_(job|auth)_restore_test_[0-9T]+$/.test(targetDatabase)) {
    throw new Error("Restore requires --source and an isolated restore_test_<timestamp> database.");
  }
  if (targetDatabase === database) throw new Error("Restore target must differ from source database.");
  const dump = await readFile(source, "utf8");
  verifyDump(dump, database);
  const sanitized = dump
      .replace(/^CREATE DATABASE\s*(?:IF NOT EXISTS\s*)?(?:\/\*[^*]*\*\/\s*)?(?:`)?[a-zA-Z0-9_]+(?:`)?[^;\r\n]*;\r?\n?/gmi, "")
      .replace(/^USE [`"][a-zA-Z0-9_]+[`"];\r?\n?/gmi, "");
  execute(container, "mysql", [
    "--protocol=TCP", "--host=127.0.0.1", "--user=root",
    "--execute", `CREATE DATABASE IF NOT EXISTS ${targetDatabase} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`,
  ], undefined, rootPassword);
  execute(container, "mysql", [
    "--protocol=TCP", "--host=127.0.0.1", "--user=root",
    "--database", targetDatabase,
  ], sanitized, rootPassword);
  const result = execute(container, "mysql", [
    "--protocol=TCP", "--host=127.0.0.1", "--user=root",
    "--database", targetDatabase, "--batch", "--skip-column-names",
    "--execute",
    "SELECT DATABASE(); SELECT version FROM flyway_schema_history ORDER BY installed_rank DESC LIMIT 1;",
  ], undefined, rootPassword);
  console.log(result.trim());
}
