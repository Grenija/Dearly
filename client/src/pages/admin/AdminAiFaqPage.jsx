import { useCallback, useEffect, useState } from 'react';
import { BookOpenCheck, Bot, Plus, Save, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { AdminBadge, AdminStatCard, useAdminSurface } from '../../components/AdminUI';

export function AdminAiPage() {
  const s = useAdminSurface();
  const { hasPerm } = useAdminAuth();
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    api
      .get('/admin/ai/analytics')
      .then((res) => setData(res.data))
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!data?.config) return;
    try {
      const { data: res } = await api.patch('/admin/ai/settings', data.config);
      setNotice(res.message);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Unable to update Dearly Guide settings.');
    }
  };

  if (!data) return <div className={`p-8 text-xs ${s.muted}`}>Loading Dearly Guide studio...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Dearly Guide AI Management</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          Configure assistant availability, response limits, personality guidelines, and inspect aggregated feedback.
        </p>
      </div>

      {notice && <div className={`${s.subCard} px-4 py-2.5 text-xs`}>{notice}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminStatCard
          title="AI Engine"
          value={data.config.activeModel}
          subtext={data.config.openaiConfigured || data.config.geminiConfigured ? 'External API Key Configured' : 'Local Verified KB Active'}
          icon={Bot}
        />
        <AdminStatCard title="Total Guide Conversations" value={data.analytics.totalConversations} />
        <AdminStatCard
          title="Feedback Entries"
          value={(data.analytics.feedbackSummary || []).reduce((a, b) => a + b.count, 0)}
        />
      </div>

      <form onSubmit={handleSave} className={`${s.card} p-5 space-y-4 text-xs`}>
        <h2 className="font-serif text-lg font-semibold">Dearly Guide Settings</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className={`${s.subCard} p-3 flex items-center gap-2 cursor-pointer`}>
            <input
              type="checkbox"
              disabled={!hasPerm('ai:manage')}
              checked={Boolean(data.config.aiAssistantEnabled)}
              onChange={(e) => setData((d) => ({ ...d, config: { ...d.config, aiAssistantEnabled: e.target.checked } }))}
            />
            <span>Enable Dearly Guide Website-Wide</span>
          </label>
          <div>
            <label className="font-medium block mb-1">Max Question Length (chars)</label>
            <input
              type="number"
              disabled={!hasPerm('ai:manage')}
              value={data.config.aiMaxResponseLength || 600}
              onChange={(e) => setData((d) => ({ ...d, config: { ...d.config, aiMaxResponseLength: Number(e.target.value) } }))}
              className={s.input}
            />
          </div>
        </div>
        <div>
          <label className="font-medium block mb-1">Welcome Message</label>
          <textarea
            rows={2}
            disabled={!hasPerm('ai:manage')}
            value={data.config.aiWelcomeMessage || ''}
            onChange={(e) => setData((d) => ({ ...d, config: { ...d.config, aiWelcomeMessage: e.target.value } }))}
            className={s.input}
          />
        </div>
        <div>
          <label className="font-medium block mb-1">Personality &amp; Safety Guidelines</label>
          <textarea
            rows={2}
            disabled={!hasPerm('ai:manage')}
            value={data.config.aiPersonalityGuidelines || ''}
            onChange={(e) => setData((d) => ({ ...d, config: { ...d.config, aiPersonalityGuidelines: e.target.value } }))}
            className={s.input}
          />
        </div>
        {hasPerm('ai:manage') && (
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-full bg-[#C98FA5] text-white px-5 py-2 font-medium">
            <Save className="w-4 h-4" /> Save Dearly Guide Config
          </button>
        )}
      </form>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className={`${s.card} p-5 space-y-2.5 text-xs`}>
          <h2 className="font-serif text-lg font-semibold">Most Asked Topics</h2>
          {(data.analytics.topTopics || []).map((t) => (
            <div key={t._id} className={`${s.subCard} p-3 flex justify-between`}>
              <span className="font-medium">{t._id}</span>
              <span className="font-semibold">{t.count} chats</span>
            </div>
          ))}
        </div>
        <div className={`${s.card} p-5 space-y-2.5 text-xs`}>
          <h2 className="font-serif text-lg font-semibold">Recent AI Feedback</h2>
          {(data.analytics.recentFeedback || []).map((fb) => (
            <div key={fb._id} className={`${s.subCard} p-3 space-y-1`}>
              <div className="flex justify-between">
                <AdminBadge tone={fb.rating === 'helpful' ? 'green' : fb.rating === 'unhelpful' ? 'amber' : 'rose'}>
                  {fb.rating}
                </AdminBadge>
                <span className={s.muted}>{new Date(fb.createdAt).toLocaleDateString()}</span>
              </div>
              {fb.comment && <p>{fb.comment}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminFaqsPage() {
  const s = useAdminSurface();
  const [faqs, setFaqs] = useState([]);
  const [form, setForm] = useState({
    question: '',
    answer: '',
    category: 'Getting Started',
    relatedFeature: '',
    relatedRoute: '',
    published: true,
  });
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/faqs');
      setFaqs(data.faqs || []);
    } catch {
      setFaqs([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/admin/faqs', form);
      setNotice(data.message);
      setForm({ question: '', answer: '', category: 'Getting Started', relatedFeature: '', relatedRoute: '', published: true });
      load();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Unable to add FAQ.');
    }
  };

  const togglePublish = async (faq) => {
    await api.patch(`/admin/faqs/${faq._id}`, { published: !faq.published });
    load();
  };

  const deleteFaq = async (id) => {
    if (!window.confirm('Delete this FAQ entry?')) return;
    await api.delete(`/admin/faqs/${id}`);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">FAQ Knowledge Base</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          Manage published questions, steps, and routes displayed in Help Centre &amp; Dearly Guide.
        </p>
      </div>

      {notice && <div className={`${s.subCard} px-4 py-2.5 text-xs`}>{notice}</div>}

      <form onSubmit={handleCreate} className={`${s.card} p-5 space-y-3 text-xs`}>
        <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
          <BookOpenCheck className="w-4 h-4 text-[#C98FA5]" /> Add FAQ Entry
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            placeholder="Question"
            value={form.question}
            onChange={(e) => setForm((f) => ({ ...f, question: e.target.value }))}
            className={s.input}
          />
          <input
            type="text"
            required
            placeholder="Category (e.g. Getting Started)"
            value={form.category}
            onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            className={s.input}
          />
          <input
            type="text"
            placeholder="Related Feature (e.g. Memory Jar)"
            value={form.relatedFeature}
            onChange={(e) => setForm((f) => ({ ...f, relatedFeature: e.target.value }))}
            className={s.input}
          />
          <input
            type="text"
            placeholder="Navigation Route (e.g. /app/memory-jar)"
            value={form.relatedRoute}
            onChange={(e) => setForm((f) => ({ ...f, relatedRoute: e.target.value }))}
            className={s.input}
          />
        </div>
        <textarea
          rows={2}
          required
          placeholder="Helpful answer..."
          value={form.answer}
          onChange={(e) => setForm((f) => ({ ...f, answer: e.target.value }))}
          className={s.input}
        />
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-full bg-[#C98FA5] text-white px-5 py-2 font-medium">
          <Plus className="w-3.5 h-3.5" /> Add FAQ
        </button>
      </form>

      <div className="space-y-2 text-xs">
        {faqs.map((faq) => (
          <div key={faq._id} className={`${s.card} p-4 flex items-start justify-between gap-3`}>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm">{faq.question}</span>
                <AdminBadge tone="rose">{faq.category}</AdminBadge>
                <AdminBadge tone={faq.published ? 'green' : 'neutral'}>
                  {faq.published ? 'Published' : 'Unpublished'}
                </AdminBadge>
              </div>
              <p className={s.muted}>{faq.answer}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => togglePublish(faq)}
                className="rounded-full border border-inherit px-3 py-1 hover:bg-[#F6DCE5]/45"
              >
                {faq.published ? 'Unpublish' : 'Publish'}
              </button>
              <button type="button" onClick={() => deleteFaq(faq._id)} className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
