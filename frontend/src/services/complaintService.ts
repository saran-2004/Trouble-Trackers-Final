import { api } from './api';
import axios from 'axios';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface ComplaintSuggestion {
  domain: string;
  priority: Priority;
  summary: string;
  tags: string[];
  confidence: number;
  // "ai" = answered by the LLM, "keywords" = the built-in fallback
  source: 'ai' | 'keywords';
}

const ComplaintService = {
  // get complaints
  // The backend returns a paginated object: { complaints, total, page, totalPages }.
  // Always hand callers a plain array so `.filter` / `.map` never crash.
  // `limit` = how many of the newest complaints to fetch (server caps it at 100).
  getAll: async (limit?: number): Promise<any[]> => {
    const res = await api.get('/complaints', { params: limit ? { limit } : undefined });
    const data = res.data;
    if (Array.isArray(data)) return data;
    return Array.isArray(data?.complaints) ? data.complaints : [];
  },

  // complaints submitted by the logged-in user (server decides who "me" is)
  getMine: async (): Promise<any[]> => {
    const res = await api.get('/complaints/mine');
    return Array.isArray(res.data) ? res.data : [];
  },

  // submit complaint
  submitComplaint: async (complaint: any) => {
    try {
      const res = await api.post('/complaints', complaint);
      return res.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response) {
        const status = error.response.status;
        const message = error.response.data?.message;

        if (status === 429) {
          throw new Error(message || 'You have reached your daily complaint limit.');
        }

        if (status === 409) {
          throw new Error(message || 'A very similar complaint was recently submitted.');
        }

        if (message) {
          throw new Error(message);
        }
      }
      throw new Error('Failed to submit complaint due to an unknown error.');
    }
  },

  // AI suggestion for the complaint form (domain, priority, summary, tags).
  // `signal` lets the form cancel an older request when the student keeps typing.
  suggest: async (
    title: string,
    description: string,
    signal?: AbortSignal
  ): Promise<ComplaintSuggestion> => {
    const res = await api.post('/complaints/suggest', { title, description }, { signal });
    return res.data;
  },

  // update status
  updateStatus: async (id: string, status: string) => {
    const res = await api.put(`/complaints/${id}/status`, { status });
    return res.data;
  },

  // assign admin
  assign: async (id: string, assignee: string) => {
    const res = await api.put(`/complaints/${id}/assign`, { assignee });
    return res.data;
  },

  // delete complaint
  delete: async (id: string) => {
    await api.delete(`/complaints/${id}`);
    return true;
  },

  // vote complaint
  voteComplaint: async (id: string, userId: string) => {
    const res = await api.patch(`/complaints/${id}/vote`, { userId });
    return res.data;
  },
};

export default ComplaintService;

// Preserve exact named structural exports
export const { submitComplaint, voteComplaint, suggest: suggestCategory } = ComplaintService;