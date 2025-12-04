import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const VersionHistory = ({ sloId, onRevert }) => {
  const [selectedVersion, setSelectedVersion] = useState(null);
  const [showDiff, setShowDiff] = useState(false);

  const versionHistory = [
  {
    id: 'v1.4',
    version: '1.4',
    author: 'Sarah Chen',
    authorAvatar: "https://img.rocket.new/generatedImages/rocket_gen_img_129b1ff05-1762273604073.png",
    authorAvatarAlt: 'Professional headshot of Asian woman with shoulder-length black hair in white blouse',
    timestamp: new Date('2025-11-02T10:15:00'),
    changeType: 'major',
    summary: 'Updated target percentage from 99.5% to 99.9% and modified warning threshold',
    changes: [
    { field: 'Target Percentage', from: '99.5%', to: '99.9%' },
    { field: 'Warning Threshold', from: '99.0%', to: '99.5%' },
    { field: 'Error Budget', from: '0.5%', to: '0.1%' }],

    status: 'current'
  },
  {
    id: 'v1.3',
    version: '1.3',
    author: 'Michael Rodriguez',
    authorAvatar: "https://img.rocket.new/generatedImages/rocket_gen_img_1317ce20a-1762248863496.png",
    authorAvatarAlt: 'Professional headshot of Hispanic man with short black hair in navy suit',
    timestamp: new Date('2025-10-28T14:30:00'),
    changeType: 'minor',
    summary: 'Added alerting configuration and updated evaluation window',
    changes: [
    { field: 'Alerting Enabled', from: 'false', to: 'true' },
    { field: 'Evaluation Window', from: '24h', to: '7d' }],

    status: 'deployed'
  },
  {
    id: 'v1.2',
    version: '1.2',
    author: 'Emily Johnson',
    authorAvatar: "https://img.rocket.new/generatedImages/rocket_gen_img_10c75be77-1762273997956.png",
    authorAvatarAlt: 'Professional headshot of blonde woman in dark blazer smiling at camera',
    timestamp: new Date('2025-10-25T09:45:00'),
    changeType: 'patch',
    summary: 'Updated SLO description and qualifier fields',
    changes: [
    { field: 'Description', from: 'Basic availability SLO', to: 'Comprehensive availability SLO for user-facing services' },
    { field: 'Qualifier', from: '', to: 'Production environment only' }],

    status: 'deployed'
  },
  {
    id: 'v1.1',
    version: '1.1',
    author: 'David Kim',
    authorAvatar: "https://img.rocket.new/generatedImages/rocket_gen_img_1b2720bf6-1762273579122.png",
    authorAvatarAlt: 'Professional headshot of Asian man with glasses in light blue shirt',
    timestamp: new Date('2025-10-20T16:20:00'),
    changeType: 'minor',
    summary: 'Changed metric source from Prometheus to Datadog',
    changes: [
    { field: 'Metric Source', from: 'Prometheus', to: 'Datadog' },
    { field: 'Critical SLO', from: 'false', to: 'true' }],

    status: 'deployed'
  },
  {
    id: 'v1.0',
    version: '1.0',
    author: 'Sarah Chen',
    authorAvatar: "https://img.rocket.new/generatedImages/rocket_gen_img_129b1ff05-1762273604073.png",
    authorAvatarAlt: 'Professional headshot of Asian woman with shoulder-length black hair in white blouse',
    timestamp: new Date('2025-10-15T11:00:00'),
    changeType: 'initial',
    summary: 'Initial SLO creation with basic configuration',
    changes: [
    { field: 'SLO Name', from: '', to: 'User Service Availability' },
    { field: 'Target Percentage', from: '', to: '99.5%' },
    { field: 'SLO Type', from: '', to: 'Availability' }],

    status: 'deployed'
  }];


  const getChangeTypeColor = (type) => {
    switch (type) {
      case 'major':return 'text-error';
      case 'minor':return 'text-warning';
      case 'patch':return 'text-accent';
      case 'initial':return 'text-success';
      default:return 'text-muted-foreground';
    }
  };

  const getChangeTypeIcon = (type) => {
    switch (type) {
      case 'major':return 'AlertTriangle';
      case 'minor':return 'Info';
      case 'patch':return 'Edit3';
      case 'initial':return 'Plus';
      default:return 'Circle';
    }
  };

  const formatTimestamp = (timestamp) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })?.format(timestamp);
  };

  const handleVersionSelect = (version) => {
    setSelectedVersion(selectedVersion?.id === version?.id ? null : version);
    setShowDiff(false);
  };

  const handleRevert = (version) => {
    if (onRevert) {
      onRevert(version);
    }
  };

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-foreground">Version History</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Track changes and revert to previous versions
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          iconName="GitBranch"
          iconPosition="left">

          Compare Versions
        </Button>
      </div>
      <div className="space-y-4">
        {versionHistory?.map((version, index) =>
        <div
          key={version?.id}
          className={`border border-border rounded-lg p-4 transition-micro cursor-pointer ${
          selectedVersion?.id === version?.id ? 'bg-muted border-primary' : 'hover:bg-muted/50'}`
          }
          onClick={() => handleVersionSelect(version)}>

            <div className="flex items-start justify-between">
              <div className="flex items-start space-x-4 flex-1">
                {/* Timeline indicator */}
                <div className="flex flex-col items-center">
                  <div className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                version?.status === 'current' ? 'bg-primary border-primary text-primary-foreground' : 'bg-card border-border text-muted-foreground'}`
                }>
                    <Icon name={getChangeTypeIcon(version?.changeType)} size={14} />
                  </div>
                  {index < versionHistory?.length - 1 &&
                <div className="w-px h-12 bg-border mt-2" />
                }
                </div>

                {/* Version details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-3 mb-2">
                    <span className="font-semibold text-foreground">v{version?.version}</span>
                    <span className={`text-xs font-medium px-2 py-1 rounded-full ${getChangeTypeColor(version?.changeType)} bg-muted`}>
                      {version?.changeType}
                    </span>
                    {version?.status === 'current' &&
                  <span className="text-xs font-medium px-2 py-1 rounded-full bg-primary text-primary-foreground">
                        Current
                      </span>
                  }
                  </div>

                  <p className="text-sm text-foreground mb-2">{version?.summary}</p>

                  <div className="flex items-center space-x-4 text-xs text-muted-foreground">
                    <div className="flex items-center space-x-2">
                      <div className="w-5 h-5 rounded-full overflow-hidden">
                        <img
                        src={version?.authorAvatar}
                        alt={version?.authorAvatarAlt}
                        className="w-full h-full object-cover" />

                      </div>
                      <span>{version?.author}</span>
                    </div>
                    <span>•</span>
                    <span>{formatTimestamp(version?.timestamp)}</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center space-x-2 ml-4">
                <Button
                variant="ghost"
                size="sm"
                iconName="Eye"
                onClick={(e) => {
                  e?.stopPropagation();
                  setShowDiff(!showDiff);
                }} />

                {version?.status !== 'current' &&
              <Button
                variant="outline"
                size="sm"
                iconName="RotateCcw"
                onClick={(e) => {
                  e?.stopPropagation();
                  handleRevert(version);
                }}>

                    Revert
                  </Button>
              }
              </div>
            </div>

            {/* Expanded details */}
            {selectedVersion?.id === version?.id &&
          <div className="mt-4 pt-4 border-t border-border">
                <h4 className="text-sm font-medium text-foreground mb-3">Changes Made:</h4>
                <div className="space-y-2">
                  {version?.changes?.map((change, changeIndex) =>
              <div key={changeIndex} className="flex items-center justify-between text-sm bg-muted rounded-md p-3">
                      <span className="font-medium text-foreground">{change?.field}</span>
                      <div className="flex items-center space-x-2">
                        {change?.from &&
                  <>
                            <span className="text-error line-through">{change?.from}</span>
                            <Icon name="ArrowRight" size={12} className="text-muted-foreground" />
                          </>
                  }
                        <span className="text-success font-medium">{change?.to}</span>
                      </div>
                    </div>
              )}
                </div>
              </div>
          }
          </div>
        )}
      </div>
      {/* Version comparison */}
      {showDiff && selectedVersion &&
      <div className="mt-6 p-4 bg-muted rounded-lg border border-border">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-foreground">Version Comparison</h3>
            <Button
            variant="ghost"
            size="sm"
            iconName="X"
            onClick={() => setShowDiff(false)} />

          </div>
          <div className="text-sm text-muted-foreground">
            Detailed comparison view would be implemented here with side-by-side diff visualization.
          </div>
        </div>
      }
    </div>);

};

export default VersionHistory;