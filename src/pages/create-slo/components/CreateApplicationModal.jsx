import React, { useState, useEffect } from 'react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';

import Icon from '../../../components/AppIcon';
import { applicationsService } from '../../../services/sloService';

const CreateApplicationModal = ({ isOpen, onClose, onApplicationCreated }) => {
  const [formData, setFormData] = useState({
    name: '',
    displayName: '',
    description: '',
    teamMembers: [],
    technologyStack: [],
    environment: 'production'
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingName, setIsCheckingName] = useState(false);
  const [nameAvailable, setNameAvailable] = useState(null);

  const environmentOptions = [
    { value: 'development', label: 'Development', description: 'Local and development environments' },
    { value: 'staging', label: 'Staging', description: 'Pre-production testing environment' },
    { value: 'production', label: 'Production', description: 'Live production environment' }
  ];

  const commonTechStack = [
    'React', 'Node.js', 'Java', 'Python', 'Spring Boot', 'Express',
    'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Docker', 'Kubernetes',
    'AWS', 'Azure', 'GCP', 'TypeScript', 'Go', 'C#', '.NET'
  ];

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setFormData({
        name: '',
        displayName: '',
        description: '',
        teamMembers: [],
        technologyStack: [],
        environment: 'production'
      });
      setErrors({});
      setNameAvailable(null);
    }
  }, [isOpen]);

  // Auto-generate name from display name
  useEffect(() => {
    if (formData?.displayName && !formData?.name) {
      const generatedName = formData?.displayName
        ?.toLowerCase()
        ?.replace(/[^a-z0-9\s-]/g, '')
        ?.replace(/\s+/g, '-')
        ?.replace(/-+/g, '-')
        ?.replace(/^-|-$/g, '');
      
      setFormData(prev => ({
        ...prev,
        name: generatedName
      }));
    }
  }, [formData?.displayName]);

  // Check name availability when name changes
  useEffect(() => {
    const checkName = async () => {
      if (!formData?.name || formData?.name?.length < 2) {
        setNameAvailable(null);
        return;
      }

      setIsCheckingName(true);
      try {
        const available = await applicationsService?.checkNameAvailability(formData?.name);
        setNameAvailable(available);
        if (!available) {
          setErrors(prev => ({
            ...prev,
            name: 'Application name is already taken'
          }));
        } else {
          setErrors(prev => {
            const newErrors = { ...prev };
            delete newErrors?.name;
            return newErrors;
          });
        }
      } catch (error) {
        console.error('Error checking name availability:', error);
      } finally {
        setIsCheckingName(false);
      }
    };

    const debounceTimer = setTimeout(checkName, 500);
    return () => clearTimeout(debounceTimer);
  }, [formData?.name]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));

    // Clear error when field is updated
    if (errors?.[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const addTechStackItem = (tech) => {
    if (!formData?.technologyStack?.includes(tech)) {
      setFormData(prev => ({
        ...prev,
        technologyStack: [...prev?.technologyStack, tech]
      }));
    }
  };

  const removeTechStackItem = (tech) => {
    setFormData(prev => ({
      ...prev,
      technologyStack: prev?.technologyStack?.filter(item => item !== tech)
    }));
  };

  const addTeamMember = (member) => {
    if (member?.trim() && !formData?.teamMembers?.includes(member?.trim())) {
      setFormData(prev => ({
        ...prev,
        teamMembers: [...prev?.teamMembers, member?.trim()]
      }));
    }
  };

  const removeTeamMember = (member) => {
    setFormData(prev => ({
      ...prev,
      teamMembers: prev?.teamMembers?.filter(item => item !== member)
    }));
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setIsSubmitting(true);
    setErrors({});

    try {
      // Validate form
      const validation = applicationsService?.validateApplication(formData);
      if (!validation?.isValid) {
        setErrors(validation?.errors);
        return;
      }

      if (nameAvailable === false) {
        setErrors({ name: 'Application name is already taken' });
        return;
      }

      // Create application
      const createdApp = await applicationsService?.create(formData);
      
      // Notify parent component
      onApplicationCreated(createdApp);
      
      // Close modal
      onClose();
    } catch (error) {
      console.error('Error creating application:', error);
      setErrors({ submit: error?.message || 'Failed to create application' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Create New Application</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            disabled={isSubmitting}
          >
            <Icon name="X" size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Display Name */}
          <Input
            label="Application Display Name"
            type="text"
            placeholder="e.g., Pet Clinic System"
            value={formData?.displayName}
            onChange={(e) => handleInputChange('displayName', e?.target?.value)}
            error={errors?.displayName}
            required
            description="Friendly name shown in the UI"
          />

          {/* Technical Name */}
          <div className="relative">
            <Input
              label="Technical Name"
              type="text"
              placeholder="e.g., petclinic"
              value={formData?.name}
              onChange={(e) => handleInputChange('name', e?.target?.value)}
              error={errors?.name}
              required
              description="Unique identifier (lowercase, hyphens allowed)"
            />
            
            {/* Name availability indicator */}
            {formData?.name && (
              <div className="absolute right-3 top-9 flex items-center">
                {isCheckingName ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                ) : nameAvailable === true ? (
                  <Icon name="Check" size={16} className="text-green-500" />
                ) : nameAvailable === false ? (
                  <Icon name="X" size={16} className="text-red-500" />
                ) : null}
              </div>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <textarea
              placeholder="Describe the purpose and functionality of this application"
              value={formData?.description}
              onChange={(e) => handleInputChange('description', e?.target?.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-primary focus:border-primary"
            />
          </div>

          {/* Environment */}
          <Select
            label="Environment"
            placeholder="Select environment"
            options={environmentOptions}
            value={formData?.environment}
            onChange={(value) => handleInputChange('environment', value)}
            error={errors?.environment}
            required
            description="Primary environment for this application"
          />

          {/* Technology Stack */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Technology Stack
            </label>
            <div className="space-y-3">
              {/* Selected technologies */}
              {formData?.technologyStack?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {formData?.technologyStack?.map((tech, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-2 py-1 bg-primary/10 text-primary text-sm rounded-md"
                    >
                      {tech}
                      <button
                        type="button"
                        onClick={() => removeTechStackItem(tech)}
                        className="ml-1 text-primary/60 hover:text-primary"
                      >
                        <Icon name="X" size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Common technologies */}
              <div className="flex flex-wrap gap-2">
                {commonTechStack
                  ?.filter(tech => !formData?.technologyStack?.includes(tech))
                  ?.slice(0, 8)
                  ?.map((tech, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => addTechStackItem(tech)}
                      className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:border-primary hover:text-primary transition-colors"
                    >
                      {tech}
                    </button>
                  ))}
              </div>
            </div>
            <p className="mt-1 text-sm text-gray-500">
              Click to add common technologies or type custom ones below
            </p>
          </div>

          {/* Team Members */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Team Members
            </label>
            <div className="space-y-3">
              {/* Selected team members */}
              {formData?.teamMembers?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {formData?.teamMembers?.map((member, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-2 py-1 bg-blue-100 text-blue-800 text-sm rounded-md"
                    >
                      {member}
                      <button
                        type="button"
                        onClick={() => removeTeamMember(member)}
                        className="ml-1 text-blue-600 hover:text-blue-800"
                      >
                        <Icon name="X" size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Add team member input */}
              <Input
                type="text"
                placeholder="Add team member or role (e.g., backend-team, john.doe)"
                onKeyDown={(e) => {
                  if (e?.key === 'Enter') {
                    e?.preventDefault();
                    addTeamMember(e?.target?.value);
                    e.target.value = '';
                  }
                }}
              />
            </div>
            <p className="mt-1 text-sm text-gray-500">
              Press Enter to add team members or roles
            </p>
          </div>

          {/* Error Message */}
          {errors?.submit && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-sm text-red-800">{errors?.submit}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="default"
              loading={isSubmitting}
              iconName="Plus"
              iconPosition="left"
              disabled={nameAvailable === false || isCheckingName}
            >
              Create Application
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateApplicationModal;