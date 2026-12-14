# Créditos

## FrequencyWords

`src/content/words.es.json` es un subconjunto derivado y filtrado de **FrequencyWords**, creado por Hermit Dave:

- Repositorio: <https://github.com/hermitdave/FrequencyWords>
- Fuente: `content/2018/es/es_50k.txt` (<https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/es/es_50k.txt>)
- Licencia: Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0), <https://creativecommons.org/licenses/by-sa/4.0/>

El archivo `src/content/words.es.json` deriva de esa lista: conserva las 10 000 palabras más frecuentes que cumplen el patrón `^[a-zñáéíóúü]{2,12}$`, sin duplicados, junto con su frecuencia. Se genera una sola vez con `scripts/build-words.mjs` y se comparte bajo la misma licencia CC BY-SA 4.0 de la obra original. Los refranes del corpus son dichos tradicionales de dominio público; el resto de las frases del corpus, los textos de referencia y las ilustraciones SVG de estiramientos se escribieron o dibujaron para este proyecto.
