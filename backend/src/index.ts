import express from 'express';
import cors from 'cors';
import uploadRouter from './routes/upload.js';
import logsRouter from './routes/logs.js';
import facetsRouter from './routes/facets.js';
import resetRouter from './routes/reset.js';

const app = express();
// The Vite dev server (:5173) and this API (:3000) are different origins, so
// the browser needs CORS headers to allow the frontend's fetch calls.
app.use(cors());
app.use(express.json());

app.use(uploadRouter);
app.use(logsRouter);
app.use(facetsRouter);
app.use(resetRouter);

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`Log server is ready: http://localhost:${PORT}`);
});
