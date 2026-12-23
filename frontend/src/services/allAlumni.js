import api from './api';

export async function allAlumni() {
  const records = new Map();
  let page = 1;
  let pages;
  do {
    const { data } = await api.get('/alumni', { params: { page, limit: 500 } });
    for (const row of data.data) records.set(row._id, row);
    pages = data.pages;
  } while (++page <= pages);
  return { data: { data: [...records.values()] } };
}
