import './config.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import routes from './routes.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5174' }));
app.use(express.json({ limit: '32kb' }));
app.use(morgan('tiny'));
app.use('/api', routes);
app.use((req,res)=>res.status(404).json({error:'API route not found.'}));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Unexpected server error.' });
});
const port = Number(process.env.API_PORT || 4000);
app.listen(port, () => console.log(`QueueLess API listening on ${port}`));
