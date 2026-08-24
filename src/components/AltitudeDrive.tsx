import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  HardDrive,
  Upload,
  FolderPlus,
  ChevronRight,
  Home,
  FileText,
  Image,
  Film,
  Music,
  FileSpreadsheet,
  File,
  Archive,
  Code,
  FileIcon,
  Trash2,
  Pencil,
  Download,
  RefreshCw,
  CloudOff,
  Link2,
  ArrowLeft,
  Grid3X3,
  List,
  Search,
  MoreVertical,
  X,
  Check,
  AlertCircle,
  Cloud,
  Folder,
  Presentation,
  FileType,
} from 'lucide-react';
import {
  getDriveStatus,
  getDriveAuthUrl,
  disconnectDrive,
  listDriveFiles,
  uploadDriveFile,
  createDriveFolder,
  deleteDriveFile,
  renameDriveFile,
  getDriveStorage,
  getDriveDownloadUrl,
  getFileCategory,
  formatBytes,
  formatRelativeTime,
  type DriveFile,
  type DriveFileList,
} from '../lib/driveApi';
import {
  notifyDriveConnected,
  notifyDriveFileUploaded,
  notifyDriveFileDeleted,
  notifyDriveFolderCreated,
} from '../lib/notifications';

// ---------------------------------------------------------------------------
// File icon mapping
// ---------------------------------------------------------------------------
const FILE_ICONS: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  folder: { icon: <Folder className="w-6 h-6" />, color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
  image: { icon: <Image className="w-6 h-6" />, color: '#ec4899', bg: 'rgba(236,72,153,0.1)' },
  video: { icon: <Film className="w-6 h-6" />, color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)' },
  audio: { icon: <Music className="w-6 h-6" />, color: '#06b6d4', bg: 'rgba(6,182,212,0.1)' },
  document: { icon: <FileText className="w-6 h-6" />, color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
  spreadsheet: { icon: <FileSpreadsheet className="w-6 h-6" />, color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
  presentation: { icon: <Presentation className="w-6 h-6" />, color: '#f97316', bg: 'rgba(249,115,22,0.1)' },
  pdf: { icon: <FileType className="w-6 h-6" />, color: '#ef4444', bg: 'rgba(239,68,68,0.1)' },
  code: { icon: <Code className="w-6 h-6" />, color: '#14b8a6', bg: 'rgba(20,184,166,0.1)' },
  archive: { icon: <Archive className="w-6 h-6" />, color: '#a78bfa', bg: 'rgba(167,139,250,0.1)' },
  other: { icon: <File className="w-6 h-6" />, color: '#64748b', bg: 'rgba(100,116,139,0.1)' },
};

function getFileIcon(mimeType: string) {
  const cat = getFileCategory(mimeType);
  return FILE_ICONS[cat] || FILE_ICONS.other;
}

// ---------------------------------------------------------------------------
// Breadcrumb component
// ---------------------------------------------------------------------------
interface BreadcrumbItem {
  id: string;
  name: string;
}

function Breadcrumbs({
  items,
  onNavigate,
}: {
  items: BreadcrumbItem[];
  onNavigate: (folderId: string) => void;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
      {items.map((item, i) => (
        <React.Fragment key={item.id}>
          {i > 0 && <ChevronRight className="w-3.5 h-3.5" style={{ color: '#94a3b8', flexShrink: 0 }} />}
          <button
            onClick={() => onNavigate(item.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '4px 8px',
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.78rem',
              fontWeight: i === items.length - 1 ? 700 : 500,
              color: i === items.length - 1 ? '#0f172a' : '#64748b',
              background: i === items.length - 1 ? 'rgba(0,168,181,0.08)' : 'transparent',
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => {
              if (i < items.length - 1) e.currentTarget.style.background = 'rgba(0,0,0,0.04)';
            }}
            onMouseLeave={(e) => {
              if (i < items.length - 1) e.currentTarget.style.background = 'transparent';
            }}
          >
            {i === 0 && <Home className="w-3.5 h-3.5" />}
            {item.name}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// File Card component
// ---------------------------------------------------------------------------
function FileCard({
  file,
  viewMode,
  onOpen,
  onDownload,
  onRename,
  onDelete,
}: {
  file: DriveFile;
  viewMode: 'grid' | 'list';
  onOpen: () => void;
  onDownload: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
  const iconData = getFileIcon(file.mimeType);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setShowMenu(false);
    }
    if (showMenu) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showMenu]);

  if (viewMode === 'list') {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '10px 16px',
          borderRadius: '10px',
          cursor: 'pointer',
          transition: 'all 0.15s',
          border: '1px solid transparent',
        }}
        onClick={onOpen}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'white';
          e.currentTarget.style.borderColor = '#e2e8f0';
          e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.04)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.borderColor = 'transparent';
          e.currentTarget.style.boxShadow = 'none';
        }}
      >
        <div
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '8px',
            background: iconData.bg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: iconData.color,
            flexShrink: 0,
          }}
        >
          {iconData.icon}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {file.name}
          </div>
        </div>
        {!isFolder && (
          <div style={{ fontSize: '0.72rem', color: '#94a3b8', flexShrink: 0, width: '60px', textAlign: 'right' }}>
            {formatBytes(file.size)}
          </div>
        )}
        <div style={{ fontSize: '0.72rem', color: '#94a3b8', flexShrink: 0, width: '80px', textAlign: 'right' }}>
          {formatRelativeTime(file.modifiedTime)}
        </div>
        <div style={{ position: 'relative' }} ref={menuRef}>
          <button
            onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
            style={{
              background: 'transparent',
              border: 'none',
              borderRadius: '6px',
              padding: '4px',
              cursor: 'pointer',
              color: '#94a3b8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0,0,0,0.05)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
          >
            <MoreVertical className="w-4 h-4" />
          </button>
          {showMenu && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: '4px',
                background: 'white',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
                minWidth: '160px',
                padding: '4px',
                zIndex: 50,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {!isFolder && (
                <button
                  onClick={() => { onDownload(); setShowMenu(false); }}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '6px', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 500, color: '#334155', width: '100%', textAlign: 'left' }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = '#f8fafc'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
              )}
              <button
                onClick={() => { onRename(); setShowMenu(false); }}
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '6px', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 500, color: '#334155', width: '100%', textAlign: 'left' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#f8fafc'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              >
                <Pencil className="w-3.5 h-3.5" /> Rename
              </button>
              <button
                onClick={() => { onDelete(); setShowMenu(false); }}
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '6px', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 500, color: '#ef4444', width: '100%', textAlign: 'left' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#fef2f2'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Grid mode
  return (
    <div
      style={{
        background: 'white',
        borderRadius: '14px',
        border: '1px solid #e8edf3',
        padding: '20px',
        cursor: 'pointer',
        transition: 'all 0.2s',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '12px',
        minHeight: '160px',
      }}
      onClick={onOpen}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.06)';
        e.currentTarget.style.borderColor = '#00a8b5';
        e.currentTarget.style.transform = 'translateY(-2px)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = 'none';
        e.currentTarget.style.borderColor = '#e8edf3';
        e.currentTarget.style.transform = 'none';
      }}
    >
      {/* Three-dot menu */}
      <div style={{ position: 'absolute', top: '10px', right: '10px' }} ref={menuRef}>
        <button
          onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
          style={{
            background: 'transparent',
            border: 'none',
            borderRadius: '6px',
            padding: '4px',
            cursor: 'pointer',
            color: '#cbd5e1',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <MoreVertical className="w-4 h-4" />
        </button>
        {showMenu && (
          <div
            style={{
              position: 'absolute',
              top: '100%',
              right: 0,
              marginTop: '4px',
              background: 'white',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
              minWidth: '150px',
              padding: '4px',
              zIndex: 50,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {!isFolder && (
              <button
                onClick={() => { onDownload(); setShowMenu(false); }}
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '6px', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 500, color: '#334155', width: '100%', textAlign: 'left' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#f8fafc'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              >
                <Download className="w-3.5 h-3.5" /> Download
              </button>
            )}
            <button
              onClick={() => { onRename(); setShowMenu(false); }}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '6px', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 500, color: '#334155', width: '100%', textAlign: 'left' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#f8fafc'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            >
              <Pencil className="w-3.5 h-3.5" /> Rename
            </button>
            <button
              onClick={() => { onDelete(); setShowMenu(false); }}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '6px', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 500, color: '#ef4444', width: '100%', textAlign: 'left' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#fef2f2'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        )}
      </div>

      {/* Icon */}
      <div
        style={{
          width: '56px',
          height: '56px',
          borderRadius: '14px',
          background: iconData.bg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: iconData.color,
          marginTop: '8px',
        }}
      >
        {iconData.icon}
      </div>

      {/* Name */}
      <div style={{ width: '100%', textAlign: 'center' }}>
        <div
          style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            color: '#1e293b',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={file.name}
        >
          {file.name}
        </div>
        <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: '2px' }}>
          {isFolder ? 'Folder' : formatBytes(file.size)}
          {file.modifiedTime ? ` · ${formatRelativeTime(file.modifiedTime)}` : ''}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Connect Screen
// ---------------------------------------------------------------------------
function ConnectScreen({ onConnect }: { onConnect: () => void }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '60vh',
        padding: '40px 20px',
      }}
    >
      {/* Logo circle */}
      <div
        style={{
          width: '100px',
          height: '100px',
          borderRadius: '28px',
          background: 'linear-gradient(135deg, #4285f4, #34a853)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '28px',
          boxShadow: '0 8px 32px rgba(66,133,244,0.25)',
        }}
      >
        <Cloud className="w-12 h-12 text-white" />
      </div>

      <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
        Connect Google Drive
      </h2>
      <p style={{ fontSize: '0.9rem', color: '#64748b', textAlign: 'center', maxWidth: '400px', lineHeight: 1.6, marginBottom: '32px' }}>
        Link your Google Drive to access altitude Drive. Your files are stored securely in your own Google account — we never see or modify anything outside the altitude folder.
      </p>

      {/* Features */}
      <div style={{ display: 'flex', gap: '24px', marginBottom: '36px', flexWrap: 'wrap', justifyContent: 'center' }}>
        {[
          { icon: <Shield className="w-5 h-5" />, label: 'Private & Secure', desc: 'Files stay in your Google Drive' },
          { icon: <HardDrive className="w-5 h-5" />, label: '15 GB Free', desc: 'Use your Google storage quota' },
          { icon: <Link2 className="w-5 h-5" />, label: 'Always Connected', desc: 'Access from any device' },
        ].map((feat, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '8px',
              width: '140px',
              padding: '16px',
              borderRadius: '12px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
            }}
          >
            <div style={{ color: '#00a8b5' }}>{feat.icon}</div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e293b', textAlign: 'center' }}>{feat.label}</div>
            <div style={{ fontSize: '0.68rem', color: '#94a3b8', textAlign: 'center' }}>{feat.desc}</div>
          </div>
        ))}
      </div>

      <button
        onClick={onConnect}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '14px 32px',
          borderRadius: '14px',
          background: 'linear-gradient(135deg, #4285f4, #34a853)',
          color: 'white',
          border: 'none',
          fontSize: '0.9rem',
          fontWeight: 700,
          cursor: 'pointer',
          boxShadow: '0 4px 16px rgba(66,133,244,0.3)',
          transition: 'all 0.2s',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.boxShadow = '0 6px 24px rgba(66,133,244,0.4)';
          e.currentTarget.style.transform = 'translateY(-1px)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.boxShadow = '0 4px 16px rgba(66,133,244,0.3)';
          e.currentTarget.style.transform = 'none';
        }}
      >
        <svg width="20" height="20" viewBox="0 0 48 48">
          <path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z" />
          <path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z" />
          <path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z" />
          <path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z" />
        </svg>
        Connect Google Drive
      </button>
    </div>
  );
}

// Missing icon import
function Shield({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Main Altitude Drive Component
// ---------------------------------------------------------------------------
export function AltitudeDrive() {
  const [connected, setConnected] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string>('');
  const [rootFolderId, setRootFolderId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Modals
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [showRename, setShowRename] = useState<DriveFile | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [showDelete, setShowDelete] = useState<DriveFile | null>(null);
  const [storage, setStorage] = useState<{ limit?: string; usage?: string; usageInDrive?: string } | null>(null);

  // Messages
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Check connection status
  useEffect(() => {
    checkStatus();
  }, []);

  async function checkStatus() {
    try {
      const status = await getDriveStatus();
      setConnected(status.connected);
      if (status.connected) {
        await loadFiles();
        loadStorage();
      }
    } catch {
      setConnected(false);
    } finally {
      setLoading(false);
    }
  }

  async function loadFiles(folderId?: string) {
    try {
      setRefreshing(true);
      const data = await listDriveFiles(folderId);
      setFiles(data.files);
      setCurrentFolderId(data.currentFolderId);
      setRootFolderId(data.rootFolderId);
      buildBreadcrumbs(data.currentFolderId, data.rootFolderId);
    } catch (err: any) {
      showToast(err.message || 'Failed to load files', 'error');
    } finally {
      setRefreshing(false);
    }
  }

  async function loadStorage() {
    try {
      const data = await getDriveStorage();
      setStorage(data.storage);
    } catch {
      // non-critical
    }
  }

  function buildBreadcrumbs(folderId: string, rootId: string) {
    // Simple: just show root → current
    if (folderId === rootId) {
      setBreadcrumbs([{ id: rootId, name: 'altitude Drive' }]);
    } else {
      setBreadcrumbs([
        { id: rootId, name: 'altitude Drive' },
        { id: folderId, name: 'Current Folder' },
      ]);
    }
  }

  function handleConnect() {
    getDriveAuthUrl().then(({ url }) => {
      const popup = window.open(url, 'drive-auth', 'width=500,height=600,scrollbars=yes');
      const handler = (e: MessageEvent) => {
        if (e.data?.type === 'drive-auth-success') {
          window.removeEventListener('message', handler);
          popup?.close();
          setConnected(true);
          loadFiles();
          loadStorage();
          showToast('Google Drive connected successfully!');
          notifyDriveConnected(e.data.email || 'your Google account').catch(() => {});
        }
      };
      window.addEventListener('message', handler);
      // Fallback: check periodically if popup closed
      const checkInterval = setInterval(() => {
        if (!popup || popup.closed) {
          clearInterval(checkInterval);
          window.removeEventListener('message', handler);
          // Re-check status
          checkStatus();
        }
      }, 1000);
    });
  }

  async function handleDisconnect() {
    try {
      await disconnectDrive();
      setConnected(false);
      setFiles([]);
      showToast('Google Drive disconnected');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  function handleFileClick(file: DriveFile) {
    if (file.mimeType === 'application/vnd.google-apps.folder') {
      loadFiles(file.id);
    } else if (file.webViewLink) {
      window.open(file.webViewLink, '_blank');
    }
  }

  async function handleCreateFolder() {
    if (!newFolderName.trim()) return;
    try {
      await createDriveFolder(newFolderName.trim(), currentFolderId);
      setShowNewFolder(false);
      setNewFolderName('');
      await loadFiles(currentFolderId);
      showToast('Folder created');
      notifyDriveFolderCreated(newFolderName.trim()).catch(() => {});
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    for (const file of Array.from(fileList)) {
      try {
        const reader = new FileReader();
        reader.onload = async () => {
          const base64 = (reader.result as string).split(',')[1];
          await uploadDriveFile({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            fileContent: base64,
            folderId: currentFolderId,
          });
          await loadFiles(currentFolderId);
          showToast(`Uploaded ${file.name}`);
          notifyDriveFileUploaded(file.name, formatBytes(file.size)).catch(() => {});
        };
        reader.readAsDataURL(file);
      } catch (err: any) {
        showToast(`Failed to upload ${file.name}: ${err.message}`, 'error');
      }
    }
    setShowUpload(false);
    e.target.value = '';
  }

  async function handleRename() {
    if (!showRename || !renameValue.trim()) return;
    try {
      await renameDriveFile(showRename.id, renameValue.trim());
      setShowRename(null);
      await loadFiles(currentFolderId);
      showToast('Renamed successfully');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  async function handleDelete() {
    if (!showDelete) return;
    try {
      await deleteDriveFile(showDelete.id);
      setShowDelete(null);
      await loadFiles(currentFolderId);
      showToast('Deleted');
      notifyDriveFileDeleted(showDelete.name).catch(() => {});
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  // Filtered files
  const filteredFiles = searchQuery
    ? files.filter((f) => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : files;

  const folderCount = filteredFiles.filter((f) => f.mimeType === 'application/vnd.google-apps.folder').length;
  const fileCount = filteredFiles.length - folderCount;

  // -------------------------------------------------------------------------
  // Loading state
  // -------------------------------------------------------------------------
  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #4285f4, #34a853)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              animation: 'pulse 1.5s ease-in-out infinite',
            }}
          >
            <Cloud className="w-6 h-6 text-white" />
          </div>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 500 }}>Loading altitude Drive…</div>
        </div>
        <style>{`@keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.7;transform:scale(0.95)} }`}</style>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Not connected
  // -------------------------------------------------------------------------
  if (!connected) {
    return <ConnectScreen onConnect={handleConnect} />;
  }

  // -------------------------------------------------------------------------
  // Main drive view
  // -------------------------------------------------------------------------
  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, #4285f4, #34a853)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(66,133,244,0.2)',
            }}
          >
            <HardDrive className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>altitude Drive</h1>
            <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '2px' }}>
              Powered by Google Drive
              {storage?.usage ? ` · ${formatBytes(storage.usage)} used` : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={() => loadFiles(currentFolderId)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              background: 'white',
              cursor: 'pointer',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: '#64748b',
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#00a8b5'; e.currentTarget.style.color = '#00a8b5'; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = '#64748b'; }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleDisconnect}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '10px',
              border: '1px solid #fecaca',
              background: 'white',
              cursor: 'pointer',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: '#ef4444',
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#fef2f2'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; }}
          >
            <CloudOff className="w-3.5 h-3.5" />
            Disconnect
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          marginBottom: '16px',
          padding: '12px 16px',
          background: 'white',
          borderRadius: '14px',
          border: '1px solid #e8edf3',
          flexWrap: 'wrap',
        }}
      >
        {/* Back button */}
        {currentFolderId !== rootFolderId && (
          <button
            onClick={() => loadFiles(rootFolderId)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '6px 10px',
              borderRadius: '8px',
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: '#00a8b5',
            }}
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
        )}

        {/* Breadcrumbs */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <Breadcrumbs
            items={breadcrumbs}
            onNavigate={(id) => loadFiles(id)}
          />
        </div>

        {/* Search */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            borderRadius: '8px',
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
            minWidth: '200px',
          }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: '#94a3b8' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files…"
            style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '0.78rem', color: '#334155', width: '100%' }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '2px', color: '#94a3b8', display: 'flex' }}
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* View toggle */}
        <div style={{ display: 'flex', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
          <button
            onClick={() => setViewMode('grid')}
            style={{
              padding: '6px 8px',
              border: 'none',
              background: viewMode === 'grid' ? '#00a8b5' : 'transparent',
              color: viewMode === 'grid' ? 'white' : '#94a3b8',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            style={{
              padding: '6px 8px',
              border: 'none',
              borderLeft: '1px solid #e2e8f0',
              background: viewMode === 'list' ? '#00a8b5' : 'transparent',
              color: viewMode === 'list' ? 'white' : '#94a3b8',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Action bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
        <button
          onClick={() => setShowNewFolder(true)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '9px 16px',
            borderRadius: '10px',
            border: '1px solid #e2e8f0',
            background: 'white',
            cursor: 'pointer',
            fontSize: '0.78rem',
            fontWeight: 600,
            color: '#334155',
            transition: 'all 0.15s',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#00a8b5'; e.currentTarget.style.color = '#00a8b5'; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = '#334155'; }}
        >
          <FolderPlus className="w-4 h-4" /> New Folder
        </button>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '9px 16px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #00a8b5, #008894)',
            color: 'white',
            cursor: 'pointer',
            fontSize: '0.78rem',
            fontWeight: 600,
            boxShadow: '0 2px 8px rgba(0,168,181,0.25)',
            transition: 'all 0.15s',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,168,181,0.35)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,168,181,0.25)'; }}
        >
          <Upload className="w-4 h-4" /> Upload Files
          <input
            type="file"
            multiple
            onChange={handleUpload}
            style={{ display: 'none' }}
          />
        </label>

        {filteredFiles.length > 0 && (
          <div style={{ marginLeft: 'auto', fontSize: '0.72rem', color: '#94a3b8' }}>
            {folderCount > 0 && `${folderCount} folder${folderCount !== 1 ? 's' : ''}`}
            {folderCount > 0 && fileCount > 0 && ' · '}
            {fileCount > 0 && `${fileCount} file${fileCount !== 1 ? 's' : ''}`}
          </div>
        )}
      </div>

      {/* Files */}
      {filteredFiles.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 20px',
            color: '#94a3b8',
          }}
        >
          <HardDrive className="w-12 h-12 mx-auto mb-4" style={{ opacity: 0.3 }} />
          <div style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '4px', color: '#64748b' }}>
            {searchQuery ? 'No files match your search' : 'This folder is empty'}
          </div>
          <div style={{ fontSize: '0.78rem' }}>
            {searchQuery ? 'Try a different search term' : 'Upload files or create a folder to get started'}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
            gap: '12px',
          }}
        >
          {filteredFiles.map((file) => (
            <FileCard
              key={file.id}
              file={file}
              viewMode="grid"
              onOpen={() => handleFileClick(file)}
              onDownload={() => {
                if (file.mimeType !== 'application/vnd.google-apps.folder') {
                  window.open(getDriveDownloadUrl(file.id), '_blank');
                }
              }}
              onRename={() => { setShowRename(file); setRenameValue(file.name); }}
              onDelete={() => setShowDelete(file)}
            />
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {filteredFiles.map((file) => (
            <FileCard
              key={file.id}
              file={file}
              viewMode="list"
              onOpen={() => handleFileClick(file)}
              onDownload={() => {
                if (file.mimeType !== 'application/vnd.google-apps.folder') {
                  window.open(getDriveDownloadUrl(file.id), '_blank');
                }
              }}
              onRename={() => { setShowRename(file); setRenameValue(file.name); }}
              onDelete={() => setShowDelete(file)}
            />
          ))}
        </div>
      )}

      {/* Storage bar */}
      {storage && (
        <div
          style={{
            marginTop: '32px',
            padding: '16px 20px',
            background: 'white',
            borderRadius: '12px',
            border: '1px solid #e8edf3',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>Storage</span>
            <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
              {formatBytes(storage.usage)} of {formatBytes(storage.limit)}
            </span>
          </div>
          <div style={{ height: '6px', background: '#f1f5f9', borderRadius: '3px', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${Math.min(
                  ((parseInt(storage.usage || '0') / parseInt(storage.limit || '1')) * 100),
                  100
                )}%`,
                background: 'linear-gradient(90deg, #4285f4, #34a853)',
                borderRadius: '3px',
                transition: 'width 0.3s ease',
              }}
            />
          </div>
        </div>
      )}

      {/* --- Modals --- */}

      {/* New Folder Modal */}
      {showNewFolder && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.4)',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setShowNewFolder(false)}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '16px',
              padding: '28px',
              width: '380px',
              maxWidth: '90vw',
              boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a', marginBottom: '16px' }}>New Folder</h3>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                fontSize: '0.85rem',
                outline: 'none',
                transition: 'border-color 0.15s',
              }}
              onFocus={(e) => { e.currentTarget.style.borderColor = '#00a8b5'; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
              <button
                onClick={() => { setShowNewFolder(false); setNewFolderName(''); }}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', background: 'white', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}
              >
                Cancel
              </button>
              <button
                onClick={handleCreateFolder}
                disabled={!newFolderName.trim()}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: newFolderName.trim() ? 'linear-gradient(135deg, #00a8b5, #008894)' : '#cbd5e1',
                  cursor: newFolderName.trim() ? 'pointer' : 'not-allowed',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: 'white',
                }}
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Modal */}
      {showRename && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.4)',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setShowRename(null)}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '16px',
              padding: '28px',
              width: '380px',
              maxWidth: '90vw',
              boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a', marginBottom: '16px' }}>Rename</h3>
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleRename()}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                fontSize: '0.85rem',
                outline: 'none',
              }}
              onFocus={(e) => { e.currentTarget.style.borderColor = '#00a8b5'; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
              <button
                onClick={() => setShowRename(null)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', background: 'white', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}
              >
                Cancel
              </button>
              <button
                onClick={handleRename}
                disabled={!renameValue.trim() || renameValue === showRename.name}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: renameValue.trim() && renameValue !== showRename.name ? 'linear-gradient(135deg, #00a8b5, #008894)' : '#cbd5e1',
                  cursor: renameValue.trim() && renameValue !== showRename.name ? 'pointer' : 'not-allowed',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: 'white',
                }}
              >
                Rename
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDelete && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.4)',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setShowDelete(null)}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '16px',
              padding: '28px',
              width: '380px',
              maxWidth: '90vw',
              boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <AlertCircle className="w-5 h-5" style={{ color: '#ef4444' }} />
              </div>
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>Delete "{showDelete.name}"?</h3>
                <p style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '2px' }}>This action cannot be undone.</p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
              <button
                onClick={() => setShowDelete(null)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', background: 'white', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#ef4444',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: 'white',
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 200,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '12px 20px',
            borderRadius: '12px',
            background: toast.type === 'success' ? '#0f172a' : '#fef2f2',
            color: toast.type === 'success' ? 'white' : '#ef4444',
            fontSize: '0.82rem',
            fontWeight: 600,
            boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
            animation: 'slideUp 0.3s ease',
          }}
        >
          {toast.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.message}
        </div>
      )}

      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin { animation: spin 1s linear infinite; }
      `}</style>
    </div>
  );
}
