import { useState } from 'react';
import { X, User, Mail, Phone, Building, MapPin, DollarSign, Calendar, FileText } from 'lucide-react';

const initialFormState = {
  name: '',
  email: '',
  phone: '',
  company: '',
  market: '',
  capitalStatus: '',
  timeline: '90 days',
  source: '',
  notes: '',
  score: 'warm',
};

export default function AddLeadModal({ onClose, onAdd }) {
  const [formData, setFormData] = useState(initialFormState);
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    if (formData.email && !/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Invalid email format';
    }
    if (!formData.phone.trim()) newErrors.phone = 'Phone is required';
    if (!formData.market.trim()) newErrors.market = 'Market is required';
    return newErrors;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const newLead = {
      id: `lead-${Date.now()}`,
      ...formData,
      stage: 'new',
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      nextAction: {
        type: 'call',
        description: 'Initial outreach call',
        dueDate: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
      },
      activities: [
        {
          id: `a-${Date.now()}`,
          type: 'note',
          description: 'Lead created',
          date: new Date().toISOString(),
        },
      ],
    };

    onAdd(newLead);
    onClose();
  };

  const InputField = ({ icon: Icon, label, name, type = 'text', placeholder, required }) => (
    <div>
      <label className="block text-sm font-medium text-gray-400 mb-2">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      <div className="relative">
        <Icon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
        <input
          type={type}
          name={name}
          value={formData[name]}
          onChange={handleChange}
          placeholder={placeholder}
          className={`
            w-full pl-12 pr-4 py-3 rounded-xl
            bg-onyx-700/50 border 
            ${errors[name] ? 'border-red-500/50' : 'border-white/5'}
            text-white placeholder-gray-500
            focus:outline-none focus:border-neon-cyan/30 focus:ring-1 focus:ring-neon-cyan/20
            transition-all duration-200
          `}
        />
      </div>
      {errors[name] && (
        <p className="text-xs text-red-400 mt-1">{errors[name]}</p>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative w-full max-w-2xl glass rounded-2xl border border-white/10 
        animate-slide-up overflow-hidden">
        
        {/* Header */}
        <div className="p-6 border-b border-white/5 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">Add New Lead</h2>
            <p className="text-sm text-gray-400 mt-1">Enter the lead's information below</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InputField
              icon={User}
              label="Full Name"
              name="name"
              placeholder="John Smith"
              required
            />
            <InputField
              icon={Building}
              label="Company"
              name="company"
              placeholder="Smith Holdings LLC"
            />
          </div>

          {/* Contact Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InputField
              icon={Mail}
              label="Email"
              name="email"
              type="email"
              placeholder="john@email.com"
              required
            />
            <InputField
              icon={Phone}
              label="Phone"
              name="phone"
              type="tel"
              placeholder="(555) 123-4567"
              required
            />
          </div>

          {/* Lead Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InputField
              icon={MapPin}
              label="Target Market"
              name="market"
              placeholder="Austin, TX"
              required
            />
            <InputField
              icon={DollarSign}
              label="Capital Status"
              name="capitalStatus"
              placeholder="$500K Available"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Timeline</label>
              <select
                name="timeline"
                value={formData.timeline}
                onChange={handleChange}
                className="w-full px-4 py-3 rounded-xl
                  bg-onyx-700/50 border border-white/5
                  text-white
                  focus:outline-none focus:border-neon-cyan/30 focus:ring-1 focus:ring-neon-cyan/20
                  transition-all duration-200"
              >
                <option value="30 days">30 days</option>
                <option value="60 days">60 days</option>
                <option value="90 days">90 days</option>
                <option value="120 days">120 days</option>
                <option value="6+ months">6+ months</option>
              </select>
            </div>
            <InputField
              icon={FileText}
              label="Source"
              name="source"
              placeholder="LinkedIn Ad"
            />
          </div>

          {/* Score Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">Initial Score</label>
            <div className="flex gap-3">
              {['hot', 'warm', 'cold'].map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, score }))}
                  className={`
                    flex-1 py-3 rounded-xl font-medium capitalize
                    transition-all duration-200 border
                    ${formData.score === score 
                      ? score === 'hot'
                        ? 'bg-pink-500/20 text-pink-400 border-pink-500/30'
                        : score === 'warm'
                        ? 'bg-orange-500/20 text-orange-400 border-orange-500/30'
                        : 'bg-slate-500/20 text-slate-400 border-slate-500/30'
                      : 'bg-onyx-700/50 text-gray-500 border-white/5 hover:border-white/20'
                    }
                  `}
                >
                  {score}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">Notes</label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              placeholder="Any additional notes about this lead..."
              rows={3}
              className="w-full px-4 py-3 rounded-xl
                bg-onyx-700/50 border border-white/5
                text-white placeholder-gray-500
                focus:outline-none focus:border-neon-cyan/30 focus:ring-1 focus:ring-neon-cyan/20
                transition-all duration-200 resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-4 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl
                bg-onyx-700/50 border border-white/10 text-gray-300
                hover:bg-white/10 hover:text-white transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-3 rounded-xl
                bg-gradient-to-r from-neon-cyan to-neon-blue text-black font-semibold
                hover:shadow-neon-cyan transition-all"
            >
              Add Lead
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
