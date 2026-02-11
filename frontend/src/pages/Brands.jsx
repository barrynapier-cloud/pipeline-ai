import React, { useState } from 'react';
import { useApp } from '../App';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { toast } from 'sonner';
import { Plus, Building2, Trash2, Edit, Settings, GripVertical } from 'lucide-react';

export default function Brands() {
  const { API, brands, fetchBrands, activeBrand, setActiveBrand } = useApp();
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editBrand, setEditBrand] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [stageForm, setStageForm] = useState({ id: '', name: '', color: '#00F0FF' });

  const handleCreate = async () => {
    if (!form.name.trim()) return;
    try {
      const res = await fetch(`${API}/api/brands`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      if (res.ok) {
        toast.success('Brand created!');
        setCreateOpen(false);
        setForm({ name: '', description: '' });
        fetchBrands();
      }
    } catch (e) {
      toast.error('Failed to create brand');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this brand?')) return;
    try {
      await fetch(`${API}/api/brands/${id}`, { method: 'DELETE' });
      toast.success('Brand deleted');
      fetchBrands();
    } catch (e) {
      toast.error('Failed to delete');
    }
  };

  const handleEditStages = (brand) => {
    setEditBrand({ ...brand });
    setEditOpen(true);
  };

  const handleAddStage = () => {
    if (!stageForm.name.trim()) return;
    const newStage = {
      id: stageForm.name.toLowerCase().replace(/\s+/g, '_'),
      name: stageForm.name,
      color: stageForm.color,
      order: editBrand.pipeline_stages?.length || 0
    };
    setEditBrand({
      ...editBrand,
      pipeline_stages: [...(editBrand.pipeline_stages || []), newStage]
    });
    setStageForm({ id: '', name: '', color: '#00F0FF' });
  };

  const handleRemoveStage = (idx) => {
    setEditBrand({
      ...editBrand,
      pipeline_stages: editBrand.pipeline_stages.filter((_, i) => i !== idx)
    });
  };

  const handleSaveStages = async () => {
    try {
      await fetch(`${API}/api/brands/${editBrand.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pipeline_stages: editBrand.pipeline_stages })
      });
      toast.success('Pipeline updated!');
      setEditOpen(false);
      fetchBrands();
    } catch (e) {
      toast.error('Failed to save');
    }
  };

  return (
    <div data-testid="brand-management-page">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>Brands</h1>
          <p className="text-sm text-white/50 mt-1">Manage your franchise brands and pipelines</p>
        </div>
        <Button
          data-testid="brand-create-button"
          onClick={() => setCreateOpen(true)}
          className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90"
        >
          <Plus className="w-4 h-4 mr-2" /> Add Brand
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {brands.map(brand => (
          <div
            key={brand.id}
            data-testid={`brand-row-${brand.id}`}
            className={`glass rounded-xl p-5 glass-hover transition-all duration-200 cursor-pointer ${
              activeBrand?.id === brand.id ? 'border-cyan-400/30 shadow-[0_0_20px_rgba(0,240,255,0.1)]' : ''
            }`}
            onClick={() => setActiveBrand(brand)}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-400/10 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-cyan-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">{brand.name}</h3>
                  <p className="text-xs text-white/40">{brand.description}</p>
                </div>
              </div>
              {activeBrand?.id === brand.id && (
                <Badge className="bg-cyan-400/20 text-cyan-400 border-cyan-400/30 text-[10px]">Active</Badge>
              )}
            </div>

            <div className="mb-3">
              <p className="text-xs text-white/40 mb-2">Pipeline Stages</p>
              <div className="flex flex-wrap gap-1.5">
                {brand.pipeline_stages?.map(stage => (
                  <Badge key={stage.id} variant="outline" className="text-[10px] py-0 px-2" style={{ borderColor: stage.color + '40', color: stage.color }}>
                    {stage.name}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-white/8">
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => { e.stopPropagation(); handleEditStages(brand); }}
                className="text-white/40 hover:text-cyan-400 text-xs h-7"
              >
                <Settings className="w-3 h-3 mr-1" /> Configure
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => { e.stopPropagation(); handleDelete(brand.id); }}
                className="text-white/40 hover:text-red-400 text-xs h-7 ml-auto"
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          </div>
        ))}

        {brands.length === 0 && (
          <div className="col-span-full glass rounded-xl p-12 text-center">
            <Building2 className="w-12 h-12 text-white/20 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-white/50">No brands yet</h3>
            <p className="text-sm text-white/30 mt-1">Create your first franchise brand to get started</p>
          </div>
        )}
      </div>

      {/* Create Brand */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-[#0A1020] border-white/10 text-white">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: 'Space Grotesk' }}>Create Brand</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-white/50 mb-1 block">Brand Name</label>
              <Input value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} placeholder="e.g., BurgerBoss" className="bg-black/20 border-white/10 text-white" />
            </div>
            <div>
              <label className="text-xs text-white/50 mb-1 block">Description</label>
              <Textarea value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} placeholder="Brief description..." className="bg-black/20 border-white/10 text-white" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} className="border-white/10 text-white/60">Cancel</Button>
            <Button onClick={handleCreate} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Stages */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="bg-[#0A1020] border-white/10 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: 'Space Grotesk' }}>Configure Pipeline: {editBrand?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {editBrand?.pipeline_stages?.map((stage, idx) => (
              <div key={idx} className="flex items-center gap-3 glass rounded-lg p-3">
                <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: stage.color }} />
                <span className="text-sm text-white/80 flex-1">{stage.name}</span>
                <Badge variant="outline" className="text-[10px] border-white/10 text-white/30 font-mono">{stage.id}</Badge>
                <Button variant="ghost" size="icon" onClick={() => handleRemoveStage(idx)} className="w-6 h-6 text-white/30 hover:text-red-400">
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            ))}
            <div className="flex items-center gap-2 pt-2">
              <Input value={stageForm.name} onChange={(e) => setStageForm({...stageForm, name: e.target.value})} placeholder="Stage name" className="bg-black/20 border-white/10 text-white flex-1" />
              <input type="color" value={stageForm.color} onChange={(e) => setStageForm({...stageForm, color: e.target.value})} className="w-10 h-10 rounded-lg bg-transparent cursor-pointer" />
              <Button onClick={handleAddStage} size="sm" className="bg-cyan-400/20 text-cyan-400 hover:bg-cyan-400/30">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} className="border-white/10 text-white/60">Cancel</Button>
            <Button onClick={handleSaveStages} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">Save Pipeline</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
