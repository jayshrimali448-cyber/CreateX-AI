import { useEffect, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FolderOpen,
  Github,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  Save,
  Send,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, ApiError } from '@/src/lib/api';
import { deleteProjectFromFirestore, saveProjectToFirestore } from '@/src/lib/firebase';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type {
  EntitlementView,
  Language,
  OutputLanguage,
  ProjectItem,
  WebsiteFile,
} from '@/src/types';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface WebsitePayload {
  projectName: string;
  summary: string;
  detectedLanguage: Language;
  files: WebsiteFile[];
  previewHtml: string;
}

interface Props {
  initialProject?: ProjectItem | null;
  seedPrompt?: string;
  seedLang?: OutputLanguage;
  onProjectSaved: (project: ProjectItem) => void;
  onProjectDeleted: (id: string) => void;
}

export function WebsiteBuilder({
  initialProject,
  seedPrompt,
  seedLang,
  onProjectSaved,
  onProjectDeleted,
}: Props) {
  const { user, setEntitlementFromServer, openSubscriptionLock } = useAuth();
  const { t, language } = useI18n();

  const [projectId, setProjectId] = useState<string | undefined>(initialProject?.id);
  const [projectName, setProjectName] = useState(initialProject?.title || 'Untitled Website');
  const [promptInput, setPromptInput] = useState(seedPrompt || '');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>(seedLang || 'auto');
  const [files, setFiles] = useState<WebsiteFile[]>([]);
  const [previewHtml, setPreviewHtml] = useState('');
  const [selectedPath, setSelectedPath] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [fullscreen, setFullscreen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [mobileTab, setMobileTab] = useState<'chat' | 'preview' | 'code'>('chat');
  const [infoModal, setInfoModal] = useState<'github' | 'publish' | null>(null);
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    if (!initialProject) return;
    try {
      const parsed = JSON.parse(initialProject.payloadJson) as Partial<WebsitePayload> & {
        chatHistory?: ChatMessage[];
      };
      setProjectId(initialProject.id);
      setProjectName(initialProject.title);
      if (Array.isArray(parsed.files)) {
        setFiles(parsed.files);
        setSelectedPath(parsed.files[0]?.path || '');
      }
      if (parsed.previewHtml) setPreviewHtml(parsed.previewHtml);
      if (Array.isArray(parsed.chatHistory)) setChatHistory(parsed.chatHistory);
      setMobileTab('preview');
    } catch {
      setError('Could not load saved website payload.');
    }
  }, [initialProject]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const activeFile = files.find((f) => f.path === selectedPath) || files[0];

  const handleGenerateOrEdit = async () => {
    const text = promptInput.trim();
    if (!text || loading) return;

    setLoading(true);
    setError('');
    const isEdit = files.length > 0 && Boolean(previewHtml);

    try {
      const endpoint = isEdit ? '/api/ai/website/edit' : '/api/ai/website/generate';
      const body = isEdit
        ? {
            instruction: text,
            outputLanguage,
            currentFiles: files,
            currentPreviewHtml: previewHtml,
            chatHistory,
          }
        : {
            prompt: text,
            outputLanguage,
            appType: 'website',
          };

      const res = await apiRequest<{
        result: WebsitePayload;
        entitlement: EntitlementView;
      }>(endpoint, { method: 'POST', body: JSON.stringify(body) });

      setEntitlementFromServer(res.entitlement);
      const next = res.result;
      setProjectName(next.projectName || projectName);
      setFiles(next.files || []);
      setSelectedPath(next.files?.[0]?.path || '');
      setPreviewHtml(next.previewHtml || '');
      const updatedChat: ChatMessage[] = [
        ...chatHistory,
        { role: 'user', text },
        { role: 'assistant', text: next.summary || 'Website updated successfully.' },
      ];
      setChatHistory(updatedChat);
      setPromptInput('');
      setRefreshKey((k) => k + 1);
      setMobileTab('preview');

      if (user) {
        const saved = await saveProjectToFirestore({
          id: projectId,
          userId: user.uid,
          title: next.projectName || projectName,
          category: 'website',
          language: next.detectedLanguage || language,
          prompt: text,
          summary: next.summary,
          payload: { ...next, chatHistory: updatedChat },
        });
        setProjectId(saved.id);
        onProjectSaved(saved);
        showToast(t.dashboard.saved);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        openSubscriptionLock();
      } else {
        setError(err instanceof Error ? err.message : 'Generation failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user || files.length === 0) return;
    setSaving(true);
    setError('');
    try {
      const saved = await saveProjectToFirestore({
        id: projectId,
        userId: user.uid,
        title: projectName.trim() || 'Untitled Website',
        category: 'website',
        language,
        prompt: chatHistory[0]?.text || projectName,
        summary: chatHistory[chatHistory.length - 1]?.text || '',
        payload: {
          projectName,
          summary: chatHistory[chatHistory.length - 1]?.text || '',
          detectedLanguage: language,
          files,
          previewHtml,
          chatHistory,
        },
      });
      setProjectId(saved.id);
      onProjectSaved(saved);
      showToast(t.dashboard.saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save project.');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async () => {
    if (!user || files.length === 0) return;
    setSaving(true);
    try {
      const copy = await saveProjectToFirestore({
        userId: user.uid,
        title: `${projectName} (Copy)`,
        category: 'website',
        language,
        prompt: chatHistory[0]?.text || projectName,
        payload: { projectName: `${projectName} (Copy)`, files, previewHtml, chatHistory },
      });
      onProjectSaved(copy);
      showToast('Project duplicated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Duplicate failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!projectId) return;
    try {
      await deleteProjectFromFirestore(projectId);
      onProjectDeleted(projectId);
      setProjectId(undefined);
      setFiles([]);
      setPreviewHtml('');
      setChatHistory([]);
      setProjectName('Untitled Website');
      showToast('Project deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleDownloadZip = async () => {
    const zip = new JSZip();
    for (const f of files) {
      zip.file(f.path.replace(/^\/+/, ''), f.content);
    }
    if (previewHtml) {
      zip.file('preview/index.html', previewHtml);
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'createx-website'}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ZIP downloaded.');
  };

  const updateFileContent = (content: string) => {
    if (!activeFile) return;
    setFiles((prev) => prev.map((f) => (f.path === activeFile.path ? { ...f, content } : f)));
  };

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const previewWidthClass =
    viewport === 'desktop' ? 'w-full' : viewport === 'tablet' ? 'w-[768px] max-w-full' : 'w-[375px] max-w-full';

  return (
    <div className="flex flex-col h-[calc(100vh-4.5rem)] min-h-[620px]">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1224]">
        <div className="flex items-center gap-3 min-w-0">
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project Name"
            className="bg-transparent font-display text-base font-semibold text-slate-900 dark:text-white border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-blue-500 focus:outline-none min-w-[160px] max-w-[260px] truncate"
          />
          {toast && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
              {toast}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving || files.length === 0}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {t.builder.saveProject}
          </button>
          <button
            type="button"
            disabled={files.length === 0}
            onClick={() => void handleDownloadZip()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:border-blue-500 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t.builder.downloadZip}
          </button>
          <button
            type="button"
            disabled={files.length === 0}
            onClick={() => void handleDuplicate()}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:border-blue-500 disabled:opacity-40 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            {t.builder.duplicate}
          </button>
          <button
            type="button"
            disabled={files.length === 0}
            onClick={() => setInfoModal('github')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:border-blue-500 disabled:opacity-40 cursor-pointer"
          >
            <Github className="w-3.5 h-3.5" />
            {t.builder.exportGithub}
          </button>
          <button
            type="button"
            disabled={files.length === 0}
            onClick={() => setInfoModal('publish')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:border-blue-500 disabled:opacity-40 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {t.builder.publish}
          </button>
          {projectId && (
            <button
              type="button"
              onClick={() => void handleDelete()}
              aria-label={t.builder.delete}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-500 hover:border-red-400 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile Panel Switcher */}
      <div className="lg:hidden flex border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1224]">
        {(['chat', 'preview', 'code'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setMobileTab(tab)}
            className={`flex-1 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              mobileTab === tab
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            {tab === 'chat'
              ? t.builder.chatPanel
              : tab === 'preview'
                ? t.builder.previewPanel
                : t.builder.codePanel}
          </button>
        ))}
      </div>

      {error && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3-Panel Builder Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left: AI Chat & Prompt History */}
        <div
          className={`${mobileTab === 'chat' ? 'flex' : 'hidden'} ${fullscreen ? 'hidden' : 'lg:flex'} flex-col w-full lg:w-[320px] xl:w-[360px] border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1020] shrink-0`}
        >
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.builder.chatPanel}
            </span>
            <select
              value={outputLanguage}
              onChange={(e) => setOutputLanguage(e.target.value as OutputLanguage)}
              aria-label={t.common.outputLanguage}
              className="text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-slate-700 dark:text-slate-200"
            >
              <option value="auto">{t.common.autoDetect}</option>
              <option value="en">English</option>
              <option value="mr">मराठी</option>
              <option value="hi">हिंदी</option>
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {chatHistory.length === 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t.builder.subtitle}
                </p>
                <div className="space-y-2">
                  {[
                    'Create a modern e-commerce website with cart and checkout UI.',
                    'माझ्यासाठी रेस्टॉरंट वेबसाइट तयार कर ज्यामध्ये मेन्यू आणि टेबल बुकिंग असेल.',
                    'मेरे लिए एक हॉस्पिटल वेबसाइट बनाओ जिसमें डॉक्टर सूची और अपॉइंटमेंट फॉर्म हो।',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setPromptInput(sample)}
                      className="w-full text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:border-blue-500 transition-colors cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatHistory.map((msg, i) => (
                <div
                  key={i}
                  className={`rounded-lg p-3 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white ml-6'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 mr-4 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {msg.text}
                </div>
              ))
            )}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-blue-600 dark:text-blue-400 p-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.dashboard.generating}
              </div>
            )}
          </div>

          <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <textarea
              rows={3}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  void handleGenerateOrEdit();
                }
              }}
              placeholder={files.length > 0 ? t.builder.editPlaceholder : t.builder.promptPlaceholder}
              className="w-full resize-none rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={loading || !promptInput.trim()}
              onClick={() => void handleGenerateOrEdit()}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              {files.length > 0 ? t.builder.applyEdit : t.builder.generateSite}
            </button>
          </div>
        </div>

        {/* Center: Live Isolated Preview */}
        <div
          className={`${mobileTab === 'preview' ? 'flex' : 'hidden'} lg:flex flex-col flex-1 min-w-0 bg-slate-100 dark:bg-[#060B18]`}
        >
          <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1224] flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg">
              {([
                { id: 'desktop', icon: Monitor, label: t.builder.desktop },
                { id: 'tablet', icon: Tablet, label: t.builder.tablet },
                { id: 'mobile', icon: Smartphone, label: t.builder.mobile },
              ] as const).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    onClick={() => setViewport(item.id)}
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                      viewport === item.id
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>

            <span className="hidden xl:inline text-[11px] text-slate-500 dark:text-slate-400">
              {t.builder.sandboxNote}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                title={t.builder.refresh}
                onClick={() => setRefreshKey((k) => k + 1)}
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title={fullscreen ? t.builder.exitFullscreen : t.builder.fullscreen}
                onClick={() => setFullscreen((v) => !v)}
                className="hidden lg:inline-flex p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500 cursor-pointer"
              >
                {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-3 sm:p-5 flex justify-center">
            {previewHtml ? (
              <iframe
                key={refreshKey}
                title="CreateX AI Isolated Live Preview"
                sandbox="allow-scripts"
                srcDoc={previewHtml}
                className={`${previewWidthClass} h-full min-h-[520px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white shadow-lg transition-all`}
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center max-w-md px-6">
                <div className="w-14 h-14 rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
                  <Code2 className="w-7 h-7" />
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {t.builder.emptyPreviewTitle}
                </h3>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  {t.builder.emptyPreviewDesc}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: File Explorer & Code Editor */}
        <div
          className={`${mobileTab === 'code' ? 'flex' : 'hidden'} ${fullscreen ? 'hidden' : 'lg:flex'} flex-col w-full lg:w-[340px] xl:w-[400px] border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1020] shrink-0`}
        >
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <FolderOpen className="w-3.5 h-3.5 text-blue-500" />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.builder.codePanel}
            </span>
            <span className="ml-auto text-[11px] text-slate-500 tabular-nums">
              {files.length} files
            </span>
          </div>

          {files.length > 0 ? (
            <>
              <div className="max-h-40 overflow-y-auto border-b border-slate-200 dark:border-slate-800 p-2 space-y-0.5">
                {files.map((file) => {
                  const active = activeFile?.path === file.path;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelectedPath(file.path)}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-left text-xs font-mono truncate cursor-pointer ${
                        active
                          ? 'bg-blue-600/15 text-blue-600 dark:text-blue-400 font-medium'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'
                      }`}
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{file.path}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex-1 flex flex-col min-h-0">
                <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <span className="truncate">{activeFile?.path}</span>
                  <button
                    type="button"
                    onClick={() => void copyText('code', activeFile?.content || '')}
                    className="inline-flex items-center gap-1 hover:text-blue-500 cursor-pointer shrink-0"
                  >
                    {copiedKey === 'code' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedKey === 'code' ? t.common.copied : t.common.copy}
                  </button>
                </div>
                <textarea
                  value={activeFile?.content || ''}
                  onChange={(e) => updateFileContent(e.target.value)}
                  spellCheck={false}
                  className="flex-1 w-full bg-slate-50 dark:bg-[#060B18] p-3 font-mono text-xs text-slate-800 dark:text-slate-200 focus:outline-none resize-none leading-relaxed"
                />
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Generated React, TypeScript, CSS, and configuration files will appear here.
            </div>
          )}
        </div>
      </div>

      {/* GitHub / Publish honest guide modal */}
      {infoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 relative">
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-2">
              {infoModal === 'github' ? t.builder.exportGithub : t.builder.publish}
            </h3>
            {infoModal === 'github' ? (
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <p>Download the ZIP bundle first, extract it locally, and push to your GitHub repository:</p>
                <pre className="rounded-lg bg-slate-950 text-slate-200 p-3 font-mono overflow-x-auto">{`git init
git add .
git commit -m "Initial CreateX AI build"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main`}</pre>
                <button
                  type="button"
                  onClick={() => void handleDownloadZip()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.builder.downloadZip}
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  Direct one-click hosting requires connecting a Vercel, Netlify, or Cloudflare Pages deployment token on the backend.
                </p>
                <p>
                  To deploy right now, download the ZIP bundle and upload the extracted folder (or connect your GitHub repo) to Vercel, Netlify, or Cloudflare Pages. The standalone <code className="font-mono">preview/index.html</code> works instantly on any static host.
                </p>
                <button
                  type="button"
                  onClick={() => void handleDownloadZip()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.builder.downloadZip}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
