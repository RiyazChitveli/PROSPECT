import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  MapPin, 
  Building2, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink, 
  Mail, 
  Copy, 
  FileText, 
  Eye, 
  ChevronRight,
  Loader2,
  Sparkles,
  Zap
} from 'lucide-react';
import axios from 'axios';
import { CITIES_LIST, US_CITIES, NICHES } from './constants';
import { Lead, AuditResult, EmailDraft } from './types';

// Components
interface LeadCardProps {
  key?: string | number;
  lead: Lead;
  onUpdate: (id: string, updates: Partial<Lead>) => void;
}

const LeadCard = ({ lead, onUpdate }: LeadCardProps) => {
  const [activeTab, setActiveTab] = useState<'audit' | 'email'>('audit');
  const [manualEmail, setManualEmail] = useState(lead.emails?.[0] || '');

  useEffect(() => {
    if (lead.emails?.length > 0 && !manualEmail) {
      setManualEmail(lead.emails[0]);
    }
  }, [lead.emails]);

  const screenshotUrl = `https://api.microlink.io?url=${encodeURIComponent(lead.website)}&screenshot=true&embed=screenshot.url`;

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const scoreColor = (score: number) => {
    if (score > 75) return 'text-green-400';
    if (score >= 50) return 'text-yellow-400';
    return 'text-red-400';
  };

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-slate-800/50 border border-white/5 rounded-xl overflow-hidden hover:border-indigo-500/30 transition-all group"
    >
      <div className="p-5 flex flex-col md:flex-row gap-6">
        {/* Left: Info & Screenshot */}
        <div className="w-full md:w-1/3 flex flex-col gap-4">
          <div className="relative aspect-video rounded-lg overflow-hidden border border-white/10 group-hover:border-indigo-500/50 transition-colors">
            <img 
              src={screenshotUrl} 
              alt={lead.name}
              className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-500"
              referrerPolicy="no-referrer"
            />
            {lead.status === 'auditing' && (
              <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center backdrop-blur-sm">
                <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
              </div>
            )}
          </div>
          
          <div>
            <h3 className="font-semibold text-lg text-slate-100 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-400" />
              {lead.name}
            </h3>
            <p className="text-slate-400 text-sm flex items-center gap-1 mt-1">
              <MapPin className="w-3 h-3" />
              {lead.address}
            </p>
            <a 
              href={lead.website} 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-indigo-400 text-xs flex items-center gap-1 mt-2 hover:underline"
            >
              <ExternalLink className="w-3 h-3" />
              {new URL(lead.website).hostname}
            </a>
          </div>

          <div className="pt-4 border-t border-white/5">
             <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-mono tracking-wider uppercase">Contact info</span>
                {lead.emails?.length > 0 ? (
                  <span className="flex items-center gap-1 text-[10px] bg-green-500/10 text-green-400 px-2 py-0.5 rounded-full border border-green-500/20">
                    <CheckCircle2 className="w-3 h-3" /> Verified
                  </span>
                ) : (
                  <span className="text-[10px] bg-slate-500/10 text-slate-400 px-2 py-0.5 rounded-full border border-white/5">
                    Email needed
                  </span>
                )}
             </div>
             <div className="mt-2 flex items-center gap-2">
                <div className="flex-1 bg-slate-900/50 border border-white/10 rounded px-2 py-1.5 flex items-center justify-between group/email">
                  <input 
                    type="text"
                    value={manualEmail}
                    onChange={(e) => setManualEmail(e.target.value)}
                    placeholder="Enter email..."
                    className="bg-transparent border-none text-xs text-slate-300 w-full focus:ring-0 placeholder:text-slate-600"
                  />
                  {manualEmail && (
                    <button 
                      onClick={() => copyToClipboard(manualEmail)}
                      className="p-1 hover:bg-white/5 rounded transition-colors"
                    >
                      <Copy className="w-3 h-3 text-slate-500" />
                    </button>
                  )}
                </div>
             </div>
          </div>
        </div>

        {/* Right: Tabs & Content */}
        <div className="flex-1 flex flex-col min-h-[320px]">
          <div className="flex gap-4 border-b border-white/5 mb-4">
            <button 
              onClick={() => setActiveTab('audit')}
              className={`pb-2 text-sm font-medium transition-colors relative ${activeTab === 'audit' ? 'text-indigo-400' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4" />
                Audit Detail
              </div>
              {activeTab === 'audit' && <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400 rounded-full" />}
            </button>
            <button 
              onClick={() => setActiveTab('email')}
              className={`pb-2 text-sm font-medium transition-colors relative ${activeTab === 'email' ? 'text-indigo-400' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                Cold Email
              </div>
              {activeTab === 'email' && <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400 rounded-full" />}
            </button>
          </div>

          <div className="flex-1 bg-slate-900/30 rounded-lg p-4 border border-white/5">
            {activeTab === 'audit' ? (
              <div className="space-y-4">
                {lead.audit ? (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-mono">
                        <span className="text-xs text-slate-500 uppercase">Trust score</span>
                        <span className={`text-xl font-bold ${scoreColor(lead.audit.score)}`}>{lead.audit.score}</span>
                      </div>
                      <Sparkles className="w-5 h-5 text-indigo-400/50" />
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-widest">Key Findings</h4>
                      <ul className="space-y-1">
                        {lead.audit.findings?.map((finding, i) => (
                          <li key={i} className="text-sm text-slate-400 flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-600 mt-1.5 shrink-0" />
                            {finding}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-3 bg-red-400/5 border border-red-400/10 rounded-lg">
                      <h4 className="text-[10px] font-bold text-red-400/70 uppercase">Identified Gap</h4>
                      <p className="text-sm text-slate-300 mt-1">{lead.audit.gap}</p>
                    </div>
                  </>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-3">
                    <Loader2 className={`w-8 h-8 ${lead.status !== 'idle' ? 'animate-spin' : ''}`} />
                    <p className="text-sm italic">{lead.status === 'idle' ? 'Waiting to process...' : 'AI Analyzing screenshot...'}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="h-full flex flex-col">
                {lead.draft ? (
                  <div className="space-y-4 h-full flex flex-col">
                    <div>
                      <label className="text-[10px] font-mono text-slate-500 uppercase">To:</label>
                      <input 
                        className="bg-transparent border-b border-white/10 w-full text-xs text-indigo-400 py-1 focus:ring-0 focus:border-indigo-400"
                        value={manualEmail}
                        onChange={(e) => setManualEmail(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-mono text-slate-500 uppercase">Subject:</label>
                      <input 
                        className="bg-transparent border-b border-white/10 w-full text-xs text-slate-300 py-1 focus:ring-0"
                        value={lead.draft.subject}
                        readOnly
                      />
                    </div>
                    <div className="flex-1 overflow-auto bg-slate-900/50 border border-white/5 rounded p-3 text-sm text-slate-400 leading-relaxed font-sans mt-2 whitespace-pre-wrap">
                      {lead.draft.body}
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button 
                        onClick={() => copyToClipboard(`${lead.draft?.subject}\n\n${lead.draft?.body}`)}
                        className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold py-2 px-4 rounded-full transition-colors shadow-lg shadow-indigo-500/20"
                      >
                        <Copy className="w-3 h-3" />
                        Copy Entire Draft
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-3">
                    <Zap className={`w-8 h-8 ${lead.status === 'drafting' ? 'text-indigo-400 animate-pulse' : ''}`} />
                    <p className="text-sm italic">
                      {lead.status === 'completed' && !lead.draft ? 'Audit completed but draft failed.' : 'Draft will generate after audit...'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default function App() {
  const [city, setCity] = useState("San Francisco");
  const [state, setState] = useState("CA");
  const [niche, setNiche] = useState(NICHES[0].value);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [currentStep, setCurrentStep] = useState<string>('');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setState(US_CITIES[city] || "");
  }, [city]);

  const updateLead = (id: string, updates: Partial<Lead>) => {
    setLeads(prev => prev.map(l => l.id === id ? { ...l, ...updates } : l));
  };

  const handleSearch = async () => {
    if (isSearching) return;
    setIsSearching(true);
    setLeads([]);
    setProgress(0);
    setCurrentStep('Geocoding location...');

    try {
      // 1. Geocode
      const geoRes = await axios.get(`/api/geocode?city=${city}&state=${state}`);
      const { place_id, lat, lon } = geoRes.data;

      // 2. Fetch leads
      setCurrentStep(`Searching for ${NICHES.find(n => n.value === niche)?.label}s...`);
      setProgress(20);
      const leadsRes = await axios.get(`/api/leads?categories=${niche}&place_id=${place_id}&lat=${lat}&lon=${lon}`);
      
      const leadsData = Array.isArray(leadsRes.data) ? leadsRes.data : [];
      const newLeads: Lead[] = leadsData.map((l: any) => ({
        ...l,
        emails: [],
        status: 'idle'
      }));
      setLeads(newLeads);
      setProgress(40);

      // 3. Sequential Lead Processing
      for (let i = 0; i < newLeads.length; i++) {
        const lead = newLeads[i];
        const stepProgress = 40 + ((i + 1) / newLeads.length) * 60;
        
        setCurrentStep(`Processing: ${lead.name}`);
        updateLead(lead.id, { status: 'scraping-emails' });

        // A. Extract Emails
        try {
          const emailRes = await axios.post('/api/extract-emails', { website: lead.website });
          updateLead(lead.id, { emails: emailRes.data.emails, status: 'auditing' });
          
          // B. Audit
          const screenshotUrl = `https://api.microlink.io?url=${encodeURIComponent(lead.website)}&screenshot=true&embed=screenshot.url`;
          const auditRes = await axios.post('/api/audit', { 
            screenshotUrl, 
            businessName: lead.name,
            website: lead.website 
          });
          updateLead(lead.id, { audit: auditRes.data, status: 'drafting' });

          // C. Draft Email
          const draftRes = await axios.post('/api/draft-email', { 
            businessName: lead.name, 
            auditResult: auditRes.data,
            niche: NICHES.find(n => n.value === niche)?.label
          });
          updateLead(lead.id, { 
            draft: { ...draftRes.data, to: emailRes.data.emails[0] || '' }, 
            status: 'completed' 
          });

        } catch (err) {
          console.error(`Failed to process lead ${lead.name}:`, err);
          updateLead(lead.id, { status: 'error', error: 'Failed in pipeline' });
        }

        setProgress(stepProgress);
      }

      setCurrentStep('Outreach pipeline ready.');
      setProgress(100);
    } catch (err: any) {
      console.error(err);
      setCurrentStep('Pipeline failed: ' + err.message);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-indigo-500/30 selection:text-indigo-200">
      <div className="max-w-7xl mx-auto px-6 py-10">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row items-center justify-between mb-12 gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-500 rounded-2xl flex items-center justify-center shadow-2xl shadow-indigo-500/50 animate-pulse">
              <Zap className="text-white w-7 h-7 fill-current" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tighter text-white uppercase italic">ProspectPilot</h1>
              <p className="text-slate-500 text-xs font-mono uppercase tracking-[0.2em]">One-Shot Agency Intel</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-slate-900/50 p-2 rounded-2xl border border-white/5 backdrop-blur-xl">
             <div className="flex flex-col px-3">
               <label className="text-[10px] font-mono text-slate-600 uppercase mb-1">Niche</label>
               <select 
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="bg-transparent border-none text-sm text-slate-300 focus:ring-0 p-0"
               >
                {NICHES.map((n, idx) => <option key={`${n.value}-${idx}`} value={n.value} className="bg-slate-900">{n.label}</option>)}
               </select>
             </div>
             
             <div className="w-px h-8 bg-white/5" />

             <div className="flex flex-col px-3">
               <label className="text-[10px] font-mono text-slate-600 uppercase mb-1">City</label>
               <select 
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="bg-transparent border-none text-sm text-slate-300 focus:ring-0 p-0"
               >
                 {CITIES_LIST.map(c => <option key={c} value={c} className="bg-slate-900">{c}</option>)}
               </select>
             </div>

             <div className="flex flex-col px-3">
               <label className="text-[10px] font-mono text-slate-600 uppercase mb-1">State</label>
               <input 
                value={state}
                disabled
                className="bg-transparent border-none text-sm text-slate-500 w-10 p-0 focus:ring-0"
               />
             </div>

             <button 
              onClick={handleSearch}
              disabled={isSearching}
              className="bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all shadow-xl shadow-indigo-500/20"
             >
                {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                {isSearching ? 'Scraping...' : 'Start Pilot'}
             </button>
          </div>
        </header>

        {/* Pipeline Progress */}
        <AnimatePresence>
          {(isSearching || progress > 0) && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-8 overflow-hidden"
            >
              <div className="bg-slate-900/50 border border-white/5 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <Zap className="w-4 h-4 text-indigo-400" />
                    <span className="text-sm font-medium text-slate-300">{currentStep}</span>
                  </div>
                  <span className="text-xs font-mono text-slate-500">{Math.round(progress)}%</span>
                </div>
                <div className="h-2 bg-slate-950 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    className="h-full bg-gradient-to-r from-indigo-600 to-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.5)]"
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Results */}
        <div className="space-y-6">
          {leads.length > 0 ? (
            <div className="grid grid-cols-1 gap-6">
              {leads.map((lead, idx) => (
                <LeadCard 
                  key={lead.id} 
                  lead={lead} 
                  onUpdate={updateLead}
                />
              ))}
            </div>
          ) : !isSearching && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-20 h-20 bg-slate-900 rounded-3xl flex items-center justify-center border border-white/5 mb-6 rotate-12">
                <Search className="w-8 h-8 text-slate-600 -rotate-12" />
              </div>
              <h2 className="text-2xl font-bold text-slate-300">Ready to scrape?</h2>
              <p className="text-slate-500 max-w-sm mt-2">Select a niche and city above to start the ProspectPilot outreach pipeline.</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

