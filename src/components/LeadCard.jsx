import { 
  Clock, 
  MapPin, 
  DollarSign, 
  Calendar,
  Phone,
  Mail,
  MoreVertical,
  Flame,
  Thermometer,
  Snowflake,
  GripVertical
} from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { SCORE_LEVELS } from '../data/mockData';

function formatTimeAgo(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
}

function formatDueDate(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = date - now;
  const diffDays = Math.floor(diffMs / 86400000);
  const diffHours = Math.floor(diffMs / 3600000);

  if (diffHours < 0) return 'Overdue';
  if (diffHours < 24) return `In ${diffHours}h`;
  return `In ${diffDays}d`;
}

const ScoreIcon = ({ score }) => {
  switch (score) {
    case 'hot':
      return <Flame className="w-3.5 h-3.5" />;
    case 'warm':
      return <Thermometer className="w-3.5 h-3.5" />;
    case 'cold':
      return <Snowflake className="w-3.5 h-3.5" />;
    default:
      return null;
  }
};

export default function LeadCard({ lead, onClick }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: lead.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const scoreConfig = SCORE_LEVELS[lead.score];
  const isOverdue = new Date(lead.nextAction?.dueDate) < new Date();

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`
        glass-card rounded-xl p-4 cursor-pointer
        border border-white/5 hover:border-neon-cyan/30
        transition-all duration-200 group
        ${isDragging ? 'opacity-50 scale-105 rotate-2' : 'hover:scale-[1.02]'}
      `}
      onClick={() => onClick(lead)}
    >
      {/* Drag Handle + Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div
            {...attributes}
            {...listeners}
            className="p-1 rounded hover:bg-white/10 cursor-grab active:cursor-grabbing"
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical className="w-4 h-4 text-gray-600" />
          </div>
          <div>
            <h3 className="font-semibold text-white group-hover:text-neon-cyan transition-colors">
              {lead.name}
            </h3>
            {lead.company && (
              <p className="text-xs text-gray-500">{lead.company}</p>
            )}
          </div>
        </div>
        
        {/* Score Badge */}
        <div className={`
          flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium
          ${scoreConfig.bgClass} ${scoreConfig.glow}
        `}>
          <ScoreIcon score={lead.score} />
          <span>{scoreConfig.label}</span>
        </div>
      </div>

      {/* Quick Info */}
      <div className="space-y-2 mb-3">
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <MapPin className="w-3.5 h-3.5 text-neon-cyan/70" />
          <span>{lead.market}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <DollarSign className="w-3.5 h-3.5 text-green-400/70" />
          <span>{lead.capitalStatus}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <Calendar className="w-3.5 h-3.5 text-neon-magenta/70" />
          <span>{lead.timeline}</span>
        </div>
      </div>

      {/* Next Action */}
      {lead.nextAction && (
        <div className={`
          rounded-lg p-3 mb-3
          ${isOverdue 
            ? 'bg-red-500/10 border border-red-500/30' 
            : 'bg-onyx-700/50 border border-white/5'
          }
        `}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-medium ${isOverdue ? 'text-red-400' : 'text-gray-300'}`}>
              Next: {lead.nextAction.description}
            </span>
          </div>
          <div className={`flex items-center gap-1 mt-1 text-xs ${isOverdue ? 'text-red-400' : 'text-gray-500'}`}>
            <Clock className="w-3 h-3" />
            <span>{formatDueDate(lead.nextAction.dueDate)}</span>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-white/5">
        <div className="flex items-center gap-2">
          <button 
            className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-neon-cyan transition-colors"
            onClick={(e) => { e.stopPropagation(); }}
          >
            <Phone className="w-4 h-4" />
          </button>
          <button 
            className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-neon-cyan transition-colors"
            onClick={(e) => { e.stopPropagation(); }}
          >
            <Mail className="w-4 h-4" />
          </button>
        </div>
        <span className="text-xs text-gray-500">
          {formatTimeAgo(lead.lastActivity)}
        </span>
      </div>
    </div>
  );
}
