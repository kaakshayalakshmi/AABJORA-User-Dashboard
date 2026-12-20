import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BriefcaseBusiness, CheckCircle2, FileText, GraduationCap, LayoutDashboard, Pencil, Upload, UserRound } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getOpportunities } from '../services/opportunityService';
import OpportunityCard from '../components/OpportunityCard';
import { completion, deleteResume, downloadResume, emptyProfile, loadProfile, loadResume, remoteProfile, saveProfile, uploadResume } from './profileService';
import './dashboard.css';

const sections = [
  { title: 'Personal details', icon: UserRound, fields: [['name', 'Full name'], ['email', 'Email address', 'email'], ['phone', 'Phone number', 'tel'], ['location', 'Location'], ['headline', 'Professional headline'], ['about', 'About you', 'textarea']] },
  { title: 'Education & experience', icon: GraduationCap, fields: [['education', 'Educational qualifications', 'textarea'], ['skills', 'Skills', 'textarea'], ['experience', 'Experience & projects', 'textarea']] },
];

export default function StudentDashboard() {
  const { savedIds } = useApp();
  const [profile, setProfile] = useState(emptyProfile);
  const [draft, setDraft] = useState(emptyProfile);
  const [resume, setResume] = useState(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState([]);
  const [feedError, setFeedError] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([loadProfile(), loadResume()]).then(([p, r]) => { if (active) { setProfile(p); setDraft(p); setResume(r); } }).catch(() => { if (active) setError('Could not load your profile. Check the profile service and try again.'); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!savedIds.length) return undefined;
    const controller = new AbortController();
    getOpportunities({ signal: controller.signal }).then((items) => { setSaved(items); setFeedError(false); }).catch(() => { if (!controller.signal.aborted) setFeedError(true); });
    return () => controller.abort();
  }, [savedIds.length]);
  const percent = completion(profile, !!resume);
  const handleSave = async (event) => {
    event.preventDefault(); setError(''); setMessage('');
    try { const result = await saveProfile(draft); setProfile({ ...emptyProfile, ...result }); setEditing(false); setMessage('Profile saved successfully.'); }
    catch { setError('Could not save your profile. Please check your connection or browser storage.'); }
  };
  const handleUpload = async (event) => {
    const file = event.target.files?.[0]; if (!file) return;
    setError(''); setMessage('');
    try { setResume(await uploadResume(file)); setMessage('Resume uploaded.'); }
    catch (e) { setError(e.message || 'Could not upload your resume.'); }
    event.target.value = '';
  };
  const handleDownload = async () => {
    try { const url = await downloadResume(resume); const a = document.createElement('a'); a.href = url; a.download = resume.name || 'resume.pdf'; a.click(); if (remoteProfile) setTimeout(() => URL.revokeObjectURL(url), 1000); }
    catch { setError('Could not download your resume.'); }
  };
  const handleRemove = async () => { try { await deleteResume(); setResume(null); setMessage('Resume removed.'); } catch { setError('Could not remove your resume.'); } };
  if (busy) return <main className="shell dashboard-loading">Loading your dashboard…</main>;
  return <main className="dashboard-page"><div className="shell dashboard-shell">
    <div className="dashboard-heading"><div><p className="section-kicker">YOUR SPACE / STUDENT DASHBOARD</p><h1>{profile.name ? `Welcome back, ${profile.name.split(' ')[0]}` : 'Your next chapter starts here.'}</h1><p>Build your profile, keep track of opportunities, and move forward with confidence.</p></div><button className="button" onClick={() => { setDraft(profile); setEditing(true); document.getElementById('profile-editor')?.scrollIntoView(); }}><Pencil size={16} /> Edit profile</button></div>
    {!remoteProfile && <div className="dashboard-notice"><strong>Browser-local workspace.</strong> Your profile, resume, and saved opportunities stay in this browser on this device. They are not connected to an account.</div>}
    {remoteProfile && <div className="dashboard-notice">Profile service mode is enabled. Saved opportunities remain on this browser until account syncing is integrated.</div>}
    {error && <div className="dashboard-alert" role="alert">{error}</div>}{message && <div className="dashboard-success" role="status">{message}</div>}
    <div className="dashboard-grid"><aside className="dashboard-sidebar"><div className="dashboard-avatar">{profile.name ? profile.name.trim().charAt(0).toUpperCase() : <UserRound size={30} />}</div><h2>{profile.name || 'Your profile'}</h2><p>{profile.headline || 'Add a headline to introduce yourself'}</p><div className="dashboard-side-links"><a href="#overview"><LayoutDashboard size={18} /> Overview</a><a href="#profile-editor"><UserRound size={18} /> My profile</a><a href="#resume"><FileText size={18} /> Resume</a><a href="#saved"><Bookmark size={18} /> Saved opportunities</a></div><div className="dashboard-tip"><strong>Make it yours</strong><p>A complete profile helps you present your skills and experience clearly.</p></div></aside>
    <div className="dashboard-content" id="overview"><div className="dashboard-stats"><div><span>Profile completion</span><strong>{percent}%</strong><div className="progress-track" role="progressbar" aria-label="Profile completion" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${percent}%` }} /></div></div><div><span>Saved opportunities</span><strong>{savedIds.length}</strong><small>Jobs and internships</small></div><div><span>Resume</span><strong className="stat-word">{resume ? 'Uploaded' : 'Not added'}</strong><small>{resume ? 'Ready to download' : 'Add your latest PDF'}</small></div></div>
    <section className="dashboard-panel" id="profile-editor"><div className="panel-heading"><div><p className="section-kicker">TELL YOUR STORY</p><h2>Student profile</h2><p>Keep your details up to date as you grow.</p></div>{!editing && <button className="button button-secondary" onClick={() => { setDraft(profile); setEditing(true); }}><Pencil size={15} /> Edit</button>}</div>
    {editing ? <form onSubmit={handleSave}>{sections.map((section) => <fieldset className="profile-fieldset" key={section.title}><legend>{section.title}</legend><div className="profile-fields">{section.fields.map(([key, label, type]) => <label key={key} className={type === 'textarea' ? 'wide-field' : ''}><span>{label}</span>{type === 'textarea' ? <textarea rows="3" value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} maxLength="4000" /> : <input type={type || 'text'} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} maxLength="200" />}</label>)}</div></fieldset>)}<div className="profile-actions"><button className="button" type="submit">Save changes</button><button type="button" className="button button-secondary" onClick={() => { setDraft(profile); setEditing(false); }}>Cancel</button></div></form> : <div className="profile-summary">{sections.map((section) => <div key={section.title}><h3><section.icon size={19} /> {section.title}</h3>{section.fields.map(([key, label]) => <div className="profile-row" key={key}><span>{label}</span><p>{profile[key] || 'Not added yet'}</p></div>)}</div>)}</div>}</section>
    <section className="dashboard-panel" id="resume"><div className="panel-heading"><div><p className="section-kicker">YOUR DOCUMENTS</p><h2>Resume</h2><p>Keep your latest resume close at hand.</p></div><FileText className="panel-icon" size={24} /></div><div className="resume-box"><div><strong>{resume?.name || 'No resume uploaded'}</strong><p>PDF only, maximum 2 MB.</p></div><div className="resume-actions"><label className="button button-secondary upload-button"><Upload size={16} /> {resume ? 'Replace' : 'Upload PDF'}<input type="file" accept=".pdf,application/pdf" onChange={handleUpload} /></label>{resume && <><button className="button button-secondary" onClick={handleDownload}>Download</button><button className="plain-action" onClick={handleRemove}>Remove</button></>}</div></div></section>
    <section className="dashboard-panel" id="saved"><div className="panel-heading"><div><p className="section-kicker">PICK UP WHERE YOU LEFT OFF</p><h2>Saved opportunities</h2><p>Your bookmarked jobs and internships, all in one place.</p></div><Bookmark className="panel-icon" size={24} /></div>{!savedIds.length ? <div className="saved-empty"><BriefcaseBusiness size={26} /><h3>Nothing saved yet</h3><p>Explore opportunities and bookmark the ones you want to revisit.</p><Link className="button button-secondary" to="/opportunities">Explore opportunities</Link></div> : feedError ? <p>Saved listings could not be loaded. Please check the opportunity feed and try again.</p> : <><div className="dashboard-saved-grid">{saved.filter((item) => savedIds.includes(item.id)).map((item) => <OpportunityCard key={item.id} opportunity={item} />)}</div>{saved.filter((item) => savedIds.includes(item.id)).length < savedIds.length && <p className="saved-hint">Some saved opportunities are no longer in the current feed.</p>}</>}</section>
    <p className="dashboard-footnote"><CheckCircle2 size={16} /> Your progress is based on the information you add above.</p></div></div></div></main>;
}
