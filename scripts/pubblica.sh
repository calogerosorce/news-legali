#!/bin/sh
# Prepara la cartella "public" per Cloudflare Pages: solo i file che devono essere online.
# (config/, data/, scripts/ e tests/ restano privati nel repository)
set -e
rm -rf public && mkdir -p public
cp -r api proposte public/
cp index.html 404.html _headers public/
for f in stato-*.html; do [ -e "$f" ] && cp "$f" public/; done
for d in demo-*; do [ -d "$d" ] && cp -r "$d" public/; done
echo "public pronto: $(find public -type f | wc -l) file"
