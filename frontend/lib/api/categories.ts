import api from '@/lib/axios';

export interface Category {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  _count?: { products: number };
}

export async function getCategories(): Promise<{ categories: Category[] }> {
  const res = await api.get('/categories');
  return res.data;
}

export async function createCategory(name: string): Promise<{ category: Category }> {
  const res = await api.post('/categories', { name });
  return res.data;
}

export async function updateCategory(id: string, name: string): Promise<{ category: Category }> {
  const res = await api.patch(`/categories/${id}`, { name });
  return res.data;
}

export async function deleteCategory(id: string): Promise<{ message: string }> {
  const res = await api.delete(`/categories/${id}`);
  return res.data;
}
