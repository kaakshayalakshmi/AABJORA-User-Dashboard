import apiClient from '../services/apiClient';

export const emptyProfile = { name: '', email: '', phone: '', location: '', headline: '', about: '', education: '', skills: '', experience: '' };
export const remoteProfile = import.meta.env.VITE_PROFILE_SOURCE === 'spring';
const profileKey = 'aabjora-student-profile-v1';
const resumeKey = 'aabjora-student-resume-v1';

export function completion(profile, hasResume) {
  const checks = [profile.name, profile.email, profile.location, profile.headline, profile.about, profile.education, profile.skills, profile.experience, hasResume];
  return Math.round(checks.filter((value) => typeof value === 'string' ? value.trim() : value).length / checks.length * 100);
}

export async function loadProfile() {
  if (remoteProfile) return { ...emptyProfile, ...(await apiClient.get('/api/profile', { withCredentials: true })).data };
  const raw = localStorage.getItem(profileKey);
  return { ...emptyProfile, ...(raw ? JSON.parse(raw) : {}) };
}
export async function saveProfile(profile) {
  if (remoteProfile) return (await apiClient.put('/api/profile', profile, { withCredentials: true })).data;
  localStorage.setItem(profileKey, JSON.stringify(profile));
  return profile;
}
export async function loadResume() {
  if (remoteProfile) {
    try { return (await apiClient.get('/api/profile/resume', { withCredentials: true })).data; }
    catch (error) { if (error.response?.status === 404) return null; throw error; }
  }
  const raw = localStorage.getItem(resumeKey);
  return raw ? JSON.parse(raw) : null;
}
export async function uploadResume(file) {
  if (file.type !== 'application/pdf' || !file.name.toLowerCase().endsWith('.pdf') || file.size > 2 * 1024 * 1024) throw new Error('Choose a PDF file no larger than 2 MB.');
  if (remoteProfile) {
    const form = new FormData(); form.append('file', file);
    return (await apiClient.post('/api/profile/resume', form, { withCredentials: true })).data;
  }
  const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('Could not read the file.')); reader.readAsDataURL(file); });
  const resume = { name: file.name, data }; localStorage.setItem(resumeKey, JSON.stringify(resume)); return resume;
}
export async function downloadResume(resume) {
  if (!remoteProfile) return resume.data;
  const response = await apiClient.get('/api/profile/resume/download', { withCredentials: true, responseType: 'blob' });
  return URL.createObjectURL(response.data);
}
export async function deleteResume() {
  if (remoteProfile) await apiClient.delete('/api/profile/resume', { withCredentials: true });
  else localStorage.removeItem(resumeKey);
}
