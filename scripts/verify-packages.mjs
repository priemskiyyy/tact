import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "tsdown";
import ts from "typescript";
import { packages, workspace } from "./packages.mjs";

// Builds and packs every package as it would be published, installs the tarballs into an empty app, and uses them there.

// What RELEASING.md publishes. It is what was installed here, and not built again.
const release = path.join(workspace, ".artifacts/release");
const consumer = mkdtempSync(path.join(tmpdir(), "tact-consumer-"));

// Somebody reads these numbers before they install anything. Raise them on purpose, not by accident.
const LARGEST = {
  "@priemskiyyy/tact": 6_850,
  "@priemskiyyy/tact-react": 480,
};

const run = (command, args, cwd = consumer) => {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      stdio: "pipe",
    });
  } catch (error) {
    throw new Error(
      `${command} ${args.join(" ")} failed:\n${error.stdout}\n${error.stderr}`,
      { cause: error },
    );
  }
};

const FORBIDDEN = [ts.SyntaxKind.AnyKeyword, ts.SyntaxKind.ReadonlyKeyword];

const verifyDeclaration = (file) => {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
  );

  const visit = (node) => {
    // `-readonly` takes one away.
    if (ts.isMappedTypeNode(node)) {
      assert(
        node.readonlyToken === undefined ||
          node.readonlyToken.kind === ts.SyntaxKind.MinusToken,
        `${file} adds readonly`,
      );
    }

    assert(
      !FORBIDDEN.includes(node.kind),
      `${file} exposes ${ts.SyntaxKind[node.kind]}`,
    );
    ts.forEachChild(node, visit);
  };

  visit(source);
};

try {
  rmSync(release, { recursive: true, force: true });
  run("pnpm", ["build"], workspace);

  const tarballs = packages.map(({ directory, manifest }) => {
    const root = path.join(workspace, directory);

    run("pnpm", ["exec", "publint", "--strict", directory], workspace);

    const folder = path.join(release, manifest.name);

    mkdirSync(folder, { recursive: true });

    const [packed] = JSON.parse(
      run(
        "npm",
        ["pack", "--ignore-scripts", "--json", "--pack-destination", folder],
        root,
      ),
    );

    const files = packed.files.map((file) => file.path);

    const entries = Object.values(manifest.exports).flatMap((conditions) =>
      Object.values(conditions),
    );

    // The core promises a skill for agents.
    const skills =
      manifest.name === "@priemskiyyy/tact"
        ? readdirSync(path.join(root, "skills")).map(
            (name) => `skills/${name}/SKILL.md`,
          )
        : [];

    // Whoever ships a copy of Noon ships its license, too.
    const bundled =
      manifest.devDependencies?.["@priemskiyyy/noon"] === undefined
        ? []
        : ["dist/noon/LICENSE"];

    for (const required of [
      "README.md",
      "LICENSE",
      ...bundled,
      ...skills,
      ...entries,
    ]) {
      assert(
        files.includes(path.normalize(required)),
        `${manifest.name} ships no ${required}`,
      );
    }

    assert.deepEqual(
      files.filter((file) =>
        /^src\/|\.(?:test|fixture|contracts)\./.test(file),
      ),
      [],
      `${manifest.name} ships files that nobody needs`,
    );

    for (const field of ["dependencies", "optionalDependencies"]) {
      assert.equal(manifest[field], undefined, `${manifest.name} has ${field}`);
    }

    assert(
      manifest.scripts?.["lint:typescript"] !== undefined,
      `${manifest.name} has no lint:typescript, so nobody checks its types`,
    );

    for (const file of readdirSync(path.join(root, "dist"), {
      recursive: true,
    })) {
      const source = path.join(root, "dist", file);

      if (!/\.(?:js|d\.ts)$/.test(file)) {
        continue;
      }

      const text = readFileSync(source, "utf8");

      assert(!/from\s+["']src\//.test(text), `${file} kept the src alias`);

      // ESLint reads the sources. This is what somebody really installs, with everything that a build may add.
      if (manifest.name === "@priemskiyyy/tact") {
        const strangers = ts
          .preProcessFile(text)
          .importedFiles.filter(({ fileName }) => !fileName.startsWith("."));

        assert.deepEqual(strangers, [], `${file} needs more than the core`);
      }

      // A website cannot load React Native, and a phone needs it to know that nobody looks.
      assert.equal(
        /from\s*["']react-native["']/.test(text),
        file === "native/utils/isInBackground.native.js",
        `${file} is in the wrong build`,
      );

      if (file.endsWith(".d.ts")) {
        verifyDeclaration(source);
      }
    }

    const tarball = path.join(folder, packed.filename);
    const sum = createHash("sha256").update(readFileSync(tarball));

    writeFileSync(
      path.join(folder, "SHA256SUMS"),
      `${sum.digest("hex")}  ${packed.filename}\n`,
    );

    return tarball;
  });

  writeFileSync(
    path.join(consumer, "package.json"),
    JSON.stringify({ name: "consumer", private: true, type: "module" }),
  );

  // What an app brings along itself. From this workspace, so that nothing is downloaded.
  const neighbours = [
    "react",
    "react-dom",
    "@types/react",
    "@types/react-dom",
    "@types/node",
  ].map((name) => realpathSync(path.join(workspace, "node_modules", name)));

  run("npm", [
    "install",
    "--offline",
    "--no-audit",
    "--no-fund",
    ...tarballs,
    ...neighbours,
  ]);

  const files = ["app.contracts.ts", "app.tsx", "tact.ts"];

  for (const file of files) {
    copyFileSync(
      path.join(workspace, "scripts/consumer", file),
      path.join(consumer, file),
    );
  }

  writeFileSync(
    path.join(consumer, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        exactOptionalPropertyTypes: true,
        skipLibCheck: false,
        declaration: true,
        jsx: "react-jsx",
        target: "es2022",
        module: "nodenext",
        lib: ["es2024", "dom", "dom.iterable"],
        types: ["node"],
      },
      files,
    }),
  );

  for (const compiler of [
    "node_modules/.bin/tsc",
    "tools/typescript-7/node_modules/.bin/tsc",
  ]) {
    run(path.join(workspace, compiler), ["-p", "."]);
    assert.equal(
      run("node", ["app.js"]).trim(),
      "<p>Nothing</p><a></a> | update | over | waits | waits | tact:somebody,tact-signed-in | premium 2,rating 5,premium 16,premium 30 | 0 complaints | 0 about the storage | 0 findings, true",
    );
  }

  const sizes = [];

  for (const { directory, manifest } of packages) {
    const { bundles } = await build({
      config: false,
      cwd: path.join(workspace, directory),
      entry: ["src/index.ts"],
      platform: "neutral",
      minify: true,
      dts: false,
      write: false,
      // Or it empties `dist`.
      clean: false,
      logLevel: "error",
    });

    const size = gzipSync(
      bundles
        .flatMap(({ chunks }) => chunks.map(({ code = "" }) => code))
        .join(""),
    ).byteLength;

    const largest = LARGEST[manifest.name] ?? 0;

    assert(
      size <= largest,
      `${manifest.name} has ${size} bytes, and not ${largest}`,
    );
    sizes.push(`${manifest.name} has ${size} bytes`);
  }

  console.log(
    `${packages.length} packages: packed, installed, type-checked on TypeScript 6 and 7, and run on Node ${process.version}. Minified and compressed, ${sizes.join(" and ")}.`,
  );
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
