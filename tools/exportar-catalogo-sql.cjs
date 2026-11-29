const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const projectRoot = path.resolve(__dirname, "..");
const sourcePath = path.join(projectRoot, "JS", "productos.js");
const outputDirectory = path.join(projectRoot, "supabase");
const outputPath = path.join(outputDirectory, "catalog-seed.sql");
const source = fs.readFileSync(sourcePath, "utf8");
const start = source.indexOf("const productos = {");
const endMarker = "\n};";
const end = source.indexOf(endMarker, start);

if (start < 0 || end < 0) {
  throw new Error("No se pudo encontrar el objeto productos en JS/productos.js");
}

const sandbox = {};
vm.runInNewContext(`${source.slice(start, end + endMarker.length)}\nglobalThis.catalogo = productos;`, sandbox);

const quote = (value) => `'${String(value).replaceAll("'", "''")}'`;
const rows = Object.entries(sandbox.catalogo).flatMap(([categoria, lista]) =>
  lista
    .filter((producto) => producto.precio > 0 && producto.nombre && producto.img && !producto.esServicio && !producto.img.endsWith(".mp4"))
    .map((producto) => `  (${quote(producto.nombre)}, ${quote(categoria)}, ${Number(producto.precio)}, 0, ${quote(producto.img)}, true)`)
);

if (rows.length === 0) {
  throw new Error("No se encontraron productos para exportar");
}

const sql = [
  "-- Catálogo inicial exportado desde JS/productos.js. El stock se inicia en cero.",
  "create unique index if not exists productos_categoria_nombre_key on public.productos (categoria, nombre);",
  "",
  "insert into public.productos (nombre, categoria, precio, stock, img, activo) values",
  rows.join(",\n"),
  "on conflict (categoria, nombre) do update set precio = excluded.precio, img = excluded.img, activo = true;",
  "",
].join("\n");

fs.mkdirSync(outputDirectory, { recursive: true });
fs.writeFileSync(outputPath, sql, "utf8");
console.log(`SQL generado con ${rows.length} productos: ${path.relative(projectRoot, outputPath)}`);
