import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Sparkles, Phone, Video, FileText, Trophy } from 'lucide-react';
import LeadCard from './LeadCard';
import { PIPELINE_STAGES } from '../data/mockData';

const stageIcons = {
  Sparkles,
  Phone,
  Video,
  FileText,
  Trophy,
};

const stageColors = {
  cyan: 'border-neon-cyan/30 bg-neon-cyan/5',
  blue: 'border-neon-blue/30 bg-neon-blue/5',
  purple: 'border-neon-purple/30 bg-neon-purple/5',
  magenta: 'border-neon-magenta/30 bg-neon-magenta/5',
  green: 'border-green-500/30 bg-green-500/5',
};

const stageTextColors = {
  cyan: 'text-neon-cyan',
  blue: 'text-neon-blue',
  purple: 'text-neon-purple',
  magenta: 'text-neon-magenta',
  green: 'text-green-400',
};

export default function Pipeline({ leads, setLeads, onLeadClick }) {
  const [activeId, setActiveId] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor)
  );

  const getLeadsForStage = (stageId) => {
    return leads.filter((lead) => lead.stage === stageId);
  };

  const handleDragStart = (event) => {
    setActiveId(event.active.id);
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    
    if (!over) {
      setActiveId(null);
      return;
    }

    const activeId = active.id;
    const overId = over.id;

    // Find the stage we're dropping into
    const overStage = PIPELINE_STAGES.find(s => s.id === overId);
    const overLead = leads.find(l => l.id === overId);
    const newStage = overStage?.id || overLead?.stage;

    if (newStage) {
      setLeads(prevLeads => 
        prevLeads.map(lead => 
          lead.id === activeId 
            ? { ...lead, stage: newStage }
            : lead
        )
      );
    }

    setActiveId(null);
  };

  const handleDragOver = (event) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    // Check if we're over a stage column
    const overStage = PIPELINE_STAGES.find(s => s.id === overId);
    if (overStage) {
      const activeLead = leads.find(l => l.id === activeId);
      if (activeLead && activeLead.stage !== overStage.id) {
        setLeads(prevLeads =>
          prevLeads.map(lead =>
            lead.id === activeId
              ? { ...lead, stage: overStage.id }
              : lead
          )
        );
      }
    }
  };

  const activeLead = leads.find(l => l.id === activeId);

  return (
    <div className="h-full p-6 overflow-x-auto">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragOver={handleDragOver}
      >
        <div className="flex gap-6 h-full min-w-max">
          {PIPELINE_STAGES.map((stage) => {
            const stageLeads = getLeadsForStage(stage.id);
            const Icon = stageIcons[stage.icon];
            
            return (
              <div
                key={stage.id}
                id={stage.id}
                className={`
                  w-80 flex-shrink-0 rounded-2xl border
                  ${stageColors[stage.color]}
                  backdrop-blur-sm
                `}
              >
                {/* Stage Header */}
                <div className="p-4 border-b border-white/5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`
                        p-2 rounded-lg bg-onyx-700/50
                        ${stageTextColors[stage.color]}
                      `}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-white">{stage.name}</h3>
                        <p className="text-xs text-gray-500">
                          {stageLeads.length} lead{stageLeads.length !== 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>
                    {/* Stage value indicator */}
                    <div className={`
                      px-2 py-1 rounded-full text-xs font-mono
                      ${stageTextColors[stage.color]} bg-onyx-700/50
                    `}>
                      {stageLeads.filter(l => l.score === 'hot').length} 🔥
                    </div>
                  </div>
                </div>

                {/* Stage Cards */}
                <SortableContext
                  items={stageLeads.map(l => l.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="p-4 space-y-4 max-h-[calc(100vh-280px)] overflow-y-auto">
                    {stageLeads.map((lead) => (
                      <LeadCard
                        key={lead.id}
                        lead={lead}
                        onClick={onLeadClick}
                      />
                    ))}
                    
                    {stageLeads.length === 0 && (
                      <div className="text-center py-8 text-gray-500">
                        <p className="text-sm">No leads in this stage</p>
                        <p className="text-xs mt-1">Drag leads here or add new</p>
                      </div>
                    )}
                  </div>
                </SortableContext>
              </div>
            );
          })}
        </div>

        {/* Drag Overlay */}
        <DragOverlay>
          {activeLead ? (
            <div className="opacity-90 rotate-3 scale-105">
              <LeadCard lead={activeLead} onClick={() => {}} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
