# Créditos

## FrequencyWords

`src/content/words.es.json` es un subconjunto derivado y filtrado de **FrequencyWords**, creado por Hermit Dave:

- Repositorio: <https://github.com/hermitdave/FrequencyWords>
- Fuente: `content/2018/es/es_50k.txt` (<https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/es/es_50k.txt>)
- Licencia: Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0), <https://creativecommons.org/licenses/by-sa/4.0/>

El archivo `src/content/words.es.json` deriva de esa lista: conserva las 10 000 palabras más frecuentes que cumplen el patrón `^[a-zñáéíóúü]{2,12}$`, están aceptadas por el diccionario ortográfico español, no están en la lista de exclusión de vulgarismos y fragmentos, no tienen duplicados y tienen frecuencia positiva, junto con su frecuencia original. Se genera una sola vez con `scripts/build-words.mjs` y se comparte bajo la misma licencia CC BY-SA 4.0 de la obra original. Los refranes del corpus son dichos tradicionales de dominio público; el resto de las frases del corpus, los textos de referencia y las ilustraciones SVG de estiramientos se escribieron o dibujaron para este proyecto.

## Diccionario y corrector ortográfico (solo build-time)

`scripts/build-words.mjs` usa las siguientes herramientas únicamente como filtro durante la generación de `words.es.json`; no se importan desde `src/` ni se distribuyen en la aplicación:

- **dictionary-es**: diccionario ortográfico español en formato hunspell, mantenido por Titus Wormer en <https://github.com/wooorm/dictionaries/tree/main/dictionaries/es> y derivado del diccionario hunspell de LibreOffice/Apache OpenOffice de Santiago Bosio (`sbosio/rla-es`). El paquete declara la licencia triple `(GPL-3.0 OR LGPL-3.0 OR MPL-1.1)`.
- **nspell**: corrector ortográfico compatible con hunspell, de Titus Wormer, licencia MIT (<https://github.com/wooorm/nspell>).
