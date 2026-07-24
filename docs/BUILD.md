# Guía de instalación y uso

## Requisitos

- Docker Desktop (solo para Qdrant)
- Python 3.11+
- Node.js 20+
- Una API key de **Groq** (gratis, sin tarjeta): https://console.groq.com → API Keys

> No se usan Anthropic ni OpenAI. El LLM es Groq (gratis) y los embeddings corren localmente
> con sentence-transformers (sin API key). La base relacional es SQLite (sin servidor).

---

## 1. Configurar variables de entorno

En la raíz del proyecto, crear `.env`:

```
GROQ_API_KEY=gsk_...            # tu key de Groq
JWT_SECRET=cualquier_string_largo_y_seguro
ADMIN_PASSWORD=codigo_para_profesores

# Opcionales (tienen default):
# QDRANT_URL=http://127.0.0.1:6333
# QDRANT_COLLECTION=bases_de_datos_2
# DATABASE_URL=sqlite:///.../socratic.db
```

`ADMIN_PASSWORD` es el **código de profesor**: quien lo ingrese al registrarse obtiene rol `professor`.

---

## 2. Levantar Qdrant (vector DB)

```bash
docker compose up -d
```

Solo levanta Qdrant en `:6333`. SQLite no necesita contenedor: es un archivo local (`socratic.db`),
creado automáticamente al iniciar el backend.

---

## 3. Instalar y correr el backend

```bash
cd backend
python -m venv venv            # primera vez
venv\Scripts\activate          # Windows — verás (venv) en el prompt
pip install -e .
uvicorn app.main:app --reload --port 8000
```

> **Importante (Windows):** activá el venv antes de `uvicorn`. Si lo corrés sin activar usa el
> Python global y falla con `ModuleNotFoundError: No module named 'langchain_groq'`.
> Alternativa sin activar: `venv\Scripts\python -m uvicorn app.main:app --reload`.

Las tablas de SQLite se crean automáticamente al iniciar (incluida una migración mínima que agrega
columnas nuevas a tablas existentes, sin Alembic).

La primera ejecución descarga el modelo de embeddings local (~120 MB), una sola vez.

---

## 4. Instalar y correr el frontend

```bash
cd frontend
npm install
npm run dev
```

Abrir la URL que imprime Vite (p. ej. http://localhost:5177).

---

## 5. Crear una cuenta de profesor

El profesor es un **tipo de usuario**, no una sección con password aparte.

1. En la pantalla de registro, completar nombre, email, contraseña.
2. En **"Código de profesor"** ingresar el valor de `ADMIN_PASSWORD`.
3. La cuenta queda con rol `professor`: ve el chat **y** el botón "🏫 Panel Profesor".

Un alumno se registra igual pero **sin** código → rol `student`, solo ve el chat.

---

## 6. Cargar los temas y sus documentos (desde el Panel Profesor)

Ya no hace falta SQL manual ni el script para el flujo normal: el profesor gestiona todo desde la web.

1. Entrar como profesor → **🏫 Panel Profesor**.
2. **Crear un tema**: número de orden + nombre (+ descripción opcional).
3. Seleccionar el tema y **arrastrar/subir documentos** (**PDF**, **Word `.docx`** o **texto `.txt`/`.md`**).
   Se fragmentan, vectorizan (embeddings locales) e indexan en Qdrant con `topic_order = N`.
   El estado de cada ingestión se ve en vivo.
4. Borrar un tema elimina también sus vectores en Qdrant.

### Alternativa por CLI (opcional)

```bash
cd backend
python scripts/ingest_pdfs.py --topic-order 1 --topic-name "Modelo Relacional" --pdf clase1.pdf clase2.pdf
```

---

## Flujo de uso (alumno)

1. Registrarse / iniciar sesión.
2. Seleccionar el tema hasta el cual se quiere estudiar.
3. Chatear. Según el tipo de mensaje el tutor:
   - **Concepto/problema** → guía socrática (preguntas).
   - **Orientación/logística** (objetivos, temario) → respuesta directa con un gancho.
   - **Trabado o pide la respuesta** → escalera de pistas y, si hace falta, la respuesta con explicación + verificación.
4. **📈 Mi progreso** muestra la evolución de la comprensión (media, por tema, línea de tiempo).

---

## Verificar que el filtro por tema funciona (clave de la tesis)

Cargar solo el Tema 1, seleccionarlo y preguntar algo propio del Tema 2. El bot no tiene ese material
—no es una promesa del prompt, es un filtro a nivel de query en Qdrant (`topic_order ≤ N`)—.
En el dashboard de Qdrant (http://localhost:6333/dashboard) se pueden inspeccionar los vectores y su metadata.
