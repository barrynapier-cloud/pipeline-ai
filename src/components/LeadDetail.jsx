import { useState } from 'react';
import { 
  X, 
  Phone, 
  Mail, 
  MapPin, 
  DollarSign, 
  Calendar,
  Clock,
  FileText,
  MessageSquare,
  Video,
  Edit3,
  Trash2,
  ChevronRight,
  Flame,
  Thermometer,
  Snowflake,
  Plus,
  Send
} from 'lucide-react';
import { PIPELINE_STAGES, SCORE_LEVELS } from '../data/mockData';

function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const activityIcons = {
  email: Mail,
  call: Phone,
  meeting: Video,
  note: MessageSquare,
  form: FileText,
};

const ScoreIcon = ({ score }) => {
  switch (score) {
    case 'hot': return <Flame className="w-4 h-4" />;
    case 'warm': return <Thermometer className="w-4 h-4" />;
    case 'cold': return <Snowflake className="w-4 h-4" />;
    default: return null;
  }
};

export default function LeadDetail({ lead, onClose, onUpdate }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [newNote, setNewNote] = useState('');
  
  const scoreConfig = SCORE_LEVELS[lead.score];
  const currentStage = PIPELINE_STAGES.find(s => s.id === lead.stage);
  const stageIndex = PIPELINE_STAGES.findIndex(s => s.id === lead.stage);

  const handleStageChange = (newStageId) => {
    onUpdate({ ...lead, stage: newStageId });
  };

  const handleScoreChange = (newScore) => {
    onUpdate({ ...lead, score: newScore });
  };

  const addNote = () => {
    if (!newNote.trim()) return;
    const newActivity = {
      id: `a${Date.now()}`,
      type: 'note',
      description: newNote,
      date: new Date().toISOString(),
    };
    onUpdate({
      ...lead,
      activities: [...lead.activities, newActivity],
      lastActivity: newActivity.date,
    });
    setNewNote('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Panel */}
      <div className="relative w-full max-w-2xl h-full glass border-l border-white/10 
        animate-slide-in overflow-hidden flex flex-col">
        
        {/* Header */}
        <div className="p-6 border-b border-white/5">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h2 className="text-2xl font-bold text-white">{lead.name}</h2>
                <div className={`
                  flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium
                  ${scoreConfig.bgClass} ${scoreConfig.glow}
                `}>
                  <ScoreIcon score={lead.score} />
                  <span>{scoreConfig.label}</span>
                </div>
              </div>
              {lead.company && (
                <p className="text-gray-400">{lead.company}</p>
              )}
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Stage Progress */}
          <div className="mt-6 flex items-center gap-2">
            {PIPELINE_STAGES.map((stage, idx) => (
              <button
                key={stage.id}
                onClick={() => handleStageChange(stage.id)}
                className={`
                  flex-1 py-2 px-3 rounded-lg text-xs font-medium
                  transition-all duration-200
                  ${idx === stageIndex 
                    ? 'bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/30' 
                    : idx < stageIndex
                    ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                    : 'bg-onyx-700/50 text-gray-500 border border-white/5 hover:border-white/20'
                  }
                `}
              >
                {stage.name}
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/5">
          {['overview', 'activity', 'notes'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`
                flex-1 py-3 text-sm font-medium capitalize
                transition-colors border-b-2
                ${activeTab === tab 
                  ? 'text-neon-cyan border-neon-cyan' 
                  : 'text-gray-400 border-transparent hover:text-white'
                }
              `}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'overview' && (
            <div className="space-y-6 animate-fade-in">
              {/* Contact Info */}
              <div className="glass-card rounded-xl p-4">
                <h3 className="text-sm font-semibold text-gray-400 mb-4">Contact Information</h3>
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-gray-300">
                    <Mail className="w-4 h-4 text-neon-cyan" />
                    <a href={`mailto:${lead.email}`} className="hover:text-neon-cyan transition-colors">
                      {lead.email}
                    </a>
                  </div>
                  <div className="flex items-center gap-3 text-gray-300">
                    <Phone className="w-4 h-4 text-neon-cyan" />
                    <a href={`tel:${lead.phone}`} className="hover:text-neon-cyan transition-colors">
                      {lead.phone}
                    </a>
                  </div>
                </div>
              </div>

              {/* Lead Details */}
              <div className="glass-card rounded-xl p-4">
                <h3 className="text-sm font-semibold text-gray-400 mb-4">Lead Details</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500">Market</label>
                    <div className="flex items-center gap-2 mt-1 text-gray-300">
                      <MapPin className="w-4 h-4 text-neon-cyan/70" />
                      {lead.market}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Capital Status</label>
                    <div className="flex items-center gap-2 mt-1 text-gray-300">
                      <DollarSign className="w-4 h-4 text-green-400/70" />
                      {lead.capitalStatus}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Timeline</label>
                    <div className="flex items-center gap-2 mt-1 text-gray-300">
                      <Calendar className="w-4 h-4 text-neon-magenta/70" />
                      {lead.timeline}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Source</label>
                    <div className="flex items-center gap-2 mt-1 text-gray-300">
                      <FileText className="w-4 h-4 text-neon-purple/70" />
                      {lead.source}
                    </div>
                  </div>
                </div>
              </div>

              {/* Score Selector */}
              <div className="glass-card rounded-xl p-4">
                <h3 className="text-sm font-semibold text-gray-400 mb-4">Lead Score</h3>
                <div className="flex gap-3">
                  {Object.entries(SCORE_LEVELS).map(([key, config]) => (
                    <button
                      key={key}
                      onClick={() => handleScoreChange(key)}
                      className={`
                        flex-1 py-3 rounded-lg font-medium
                        transition-all duration-200 border
                        ${lead.score === key 
                          ? `${config.bgClass} border-current` 
                          : 'bg-onyx-700/50 text-gray-500 border-white/5 hover:border-white/20'
                        }
                      `}
                    >
                      {config.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div className="glass-card rounded-xl p-4">
                <h3 className="text-sm font-semibold text-gray-400 mb-4">Notes</h3>
                <p className="text-gray-300">{lead.notes || 'No notes yet.'}</p>
              </div>
            </div>
          )}

          {activeTab === 'activity' && (
            <div className="animate-fade-in">
              <div className="relative">
                {/* Timeline line */}
                <div className="absolute left-6 top-0 bottom-0 w-px bg-gradient-to-b from-neon-cyan via-neon-magenta to-neon-blue opacity-30" />
                
                {/* Activities */}
                <div className="space-y-6">
                  {[...lead.activities].reverse().map((activity, idx) => {
                    const Icon = activityIcons[activity.type] || MessageSquare;
                    return (
                      <div key={activity.id} className="relative flex gap-4 animate-slide-up" style={{ animationDelay: `${idx * 50}ms` }}>
                        <div className="relative z-10 w-12 h-12 rounded-full bg-onyx-700 border border-white/10 flex items-center justify-center">
                          <Icon className="w-5 h-5 text-neon-cyan" />
                        </div>
                        <div className="flex-1 glass-card rounded-xl p-4">
                          <p className="text-gray-300">{activity.description}</p>
                          <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
                            <Clock className="w-3 h-3" />
                            {formatDate(activity.date)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-4 animate-fade-in">
              {/* Add Note */}
              <div className="glass-card rounded-xl p-4">
                <textarea
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Add a note..."
                  className="w-full bg-transparent text-white placeholder-gray-500 
                    resize-none focus:outline-none"
                  rows={3}
                />
                <div className="flex justify-end mt-3">
                  <button
                    onClick={addNote}
                    disabled={!newNote.trim()}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg
                      bg-neon-cyan/20 text-neon-cyan font-medium
                      hover:bg-neon-cyan/30 disabled:opacity-50 disabled:cursor-not-allowed
                      transition-all"
                  >
                    <Send className="w-4 h-4" />
                    Add Note
                  </button>
                </div>
              </div>

              {/* Notes List */}
              {lead.activities
                .filter(a => a.type === 'note')
                .reverse()
                .map((note) => (
                  <div key={note.id} className="glass-card rounded-xl p-4">
                    <p className="text-gray-300">{note.description}</p>
                    <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
                      <Clock className="w-3 h-3" />
                      {formatDate(note.date)}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Actions Footer */}
        <div className="p-4 border-t border-white/5 flex gap-3">
          <button className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl
            bg-onyx-700/50 border border-white/10 text-gray-300
            hover:bg-white/10 hover:text-white transition-all">
            <Phone className="w-4 h-4" />
            Call
          </button>
          <button className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl
            bg-onyx-700/50 border border-white/10 text-gray-300
            hover:bg-white/10 hover:text-white transition-all">
            <Mail className="w-4 h-4" />
            Email
          </button>
          <button className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl
            bg-gradient-to-r from-neon-cyan to-neon-blue text-black font-semibold
            hover:shadow-neon-cyan transition-all">
            <Video className="w-4 h-4" />
            Schedule
          </button>
        </div>
      </div>
    </div>
  );
}
