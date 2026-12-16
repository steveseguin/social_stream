 // Add this to popup.js near the PollManager
const ProfileManager = {
  profiles: [],
  currentProfileId: null,
  profilesLoaded: false,

  init() {
    document.getElementById('profilesList').addEventListener('click', (e) => {
      const deleteButton = e.target.closest('.delete-profile');
      const activateButton = e.target.closest('.activate-profile');

      if (deleteButton) {
        const profileItem = deleteButton.closest('.profile-item');
        const profileId = profileItem.dataset.profileId;
        if (confirm('Are you sure you want to delete this profile?')) {
          this.profiles = this.profiles.filter(p => p.id !== profileId);
          if (this.currentProfileId === profileId) {
            this.currentProfileId = null;
          }
          this.updateProfilesList();
          this.saveProfilesToStorage();
        }
      } else if (activateButton) {
        const profileItem = activateButton.closest('.profile-item');
        const profileId = profileItem.dataset.profileId;
        this.loadProfile(profileId);
      }
    });

    // Load profiles from storage
    chrome.runtime.sendMessage({cmd: "getSettings"}, (response) => {
      this.loadProfilesFromResponse(response);
    });
  },

  loadProfilesFromResponse(response) {
    if (this.profilesLoaded) return;
    if (response && response.settings && response.settings.savedProfiles && response.settings.savedProfiles.json) {
      try {
        this.profiles = JSON.parse(response.settings.savedProfiles.json);
        this.profilesLoaded = true;
        this.updateProfilesList();
      } catch(e) {
        console.error("Error parsing saved profiles:", e);
      }
    }
  },

  async saveCurrentProfile() {
    const profileName = await prompt("Enter a name for this profile:", "My Profile");
    if (!profileName) return;

    chrome.runtime.sendMessage({cmd: "getSettings"}, (response) => {
      const currentSettings = (response && response.settings) ? response.settings : {};

      // Strip savedProfiles from the snapshot to prevent recursive data growth
      // and to avoid overwriting the profiles list when loading a profile
      const settingsSnapshot = Object.assign({}, currentSettings);
      delete settingsSnapshot.savedProfiles;

      const newProfile = {
        id: Date.now().toString(),
        name: profileName,
        dateCreated: new Date().toISOString(),
        settings: settingsSnapshot
      };

      this.profiles.push(newProfile);
      this.currentProfileId = newProfile.id;
      this.updateProfilesList();
      this.saveProfilesToStorage();

      alert(`Profile "${profileName}" saved successfully!`);
    });

  },

  loadProfile(profileId) {
    const profile = this.profiles.find(p => p.id === profileId);
    if (!profile) return;

    if (!confirm(`Load profile "${profile.name}"? This will replace all your current settings.`)) {
      return;
    }

    // Apply the settings from the profile (skip savedProfiles to preserve current profiles list)
    const paramNums = Object.values(getTargetMap());
    // Unchecked options are omitted from saved profiles. Showing private values requires an explicit opt-in.
    const entries = Object.entries(profile.settings);
    if (!profile.settings.showsessiondetails) entries.unshift(['showsessiondetails', { setting: false }]);
    for (const [key, settingObj] of entries) {
      if (key === 'savedProfiles') continue;
      try {
        processObjectSetting(key, settingObj, true, paramNums, {settings: profile.settings});
      } catch (e) {
        console.error(`Error applying setting ${key}:`, e);
      }
    }

    this.currentProfileId = profileId;
    this.updateProfilesList();
    
    // Force a refresh of links and UI elements
    refreshLinks();
    
    // Refresh the UI with the new settings
    chrome.runtime.sendMessage({cmd: "getSettings"}, (response) => {
      update(response, false);
    });
    
    alert(`Profile "${profile.name}" loaded successfully!`);
    window.location.reload();

  },

  updateProfilesList() {
    const container = document.getElementById('profilesList');
    if (!container) return;
    
    container.innerHTML = '';

    this.profiles.sort((a, b) => {
      if (a.id === this.currentProfileId) return -1;
      if (b.id === this.currentProfileId) return 1;
      return b.dateCreated.localeCompare(a.dateCreated);
    }).forEach(profile => {
      const isActive = profile.id === this.currentProfileId;
      
      const profileElement = document.createElement('div');
      profileElement.className = 'profile-item';
      profileElement.dataset.profileId = profile.id;
      profileElement.style.cssText = 'display: flex; justify-content: space-between; align-items: center; padding: 8px; margin: 8px 0; background: rgba(0,0,0,0.1); border-radius: 4px;';
      
      if (isActive) {
        profileElement.style.background = 'rgba(0,255,0,0.1)';
        profileElement.style.borderLeft = '3px solid #00cc00';
      }

      const profileDate = new Date(profile.dateCreated);
      const dateStr = profileDate.toLocaleDateString();

      profileElement.innerHTML = `
        <div class="profile-info" style="flex-grow: 1;">
          <div class="profile-name" style="font-weight: ${isActive ? 'bold' : 'normal'};"></div>
          <div class="profile-date" style="font-size: 0.8em; opacity: 0.7;">${dateStr}</div>
        </div>
        <div class="profile-actions">
          ${!isActive ? `<button class="activate-profile glowingButton" style="margin-right: 5px;"><span data-translate="load-profiles">Load</span></button>` : ''}
          <button class="delete-profile glowingButton" style="background: #ff4444;"><span data-translate="delete-profiles">Delete</span></button>
        </div>
      `;
      profileElement.querySelector('.profile-name').textContent = profile.name;
      container.appendChild(profileElement);
    });
    
    if (this.profiles.length === 0) {
      container.innerHTML = '<div style="text-align: center; padding: 10px; color: #888;">No profiles saved yet</div>';
    }
  },

  saveProfilesToStorage() {
    chrome.runtime.sendMessage({
      cmd: "saveSetting",
      type: "json",
      setting: "savedProfiles",
      value: JSON.stringify(this.profiles)
    });
  }
};

