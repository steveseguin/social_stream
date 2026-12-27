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
        const name = profileItem.querySelector('.profile-name').textContent;
        if (confirm(formatPopupTranslation('popup-profile-confirm-delete', 'Delete profile "{name}"?', { name }))) {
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
    const profileName = await prompt(getTranslation('popup-profile-name', 'Profile name'), getTranslation('popup-profile-default', 'My Profile'));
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

      alert(formatPopupTranslation('popup-profile-saved', 'Saved profile "{name}".', { name: profileName }));
    });

  },

  loadProfile(profileId) {
    const profile = this.profiles.find(p => p.id === profileId);
    if (!profile) return;

    if (!confirm(formatPopupTranslation('popup-profile-confirm-load', 'Load profile "{name}"? This will replace your current settings.', { name: profile.name }))) {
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
    
    alert(formatPopupTranslation('popup-profile-loaded', 'Loaded profile "{name}".', { name: profile.name }));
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
    }).forEach((profile, index) => {
      const isActive = profile.id === this.currentProfileId;
      
      const profileElement = document.createElement('div');
      profileElement.className = 'profile-item';
      profileElement.dataset.profileId = profile.id;
      profileElement.setAttribute('role', 'group');
      if (isActive) profileElement.setAttribute('aria-current', 'true');
      profileElement.setAttribute('aria-labelledby', 'profile-name-' + index);
      profileElement.innerHTML = `
        <div class="profile-info">
          <strong class="profile-name" id="profile-name-${index}"></strong>
          <div class="profile-date"></div>
        </div>
        <div class="popup-file-actions">
          ${isActive ? '' : '<button type="button" class="activate-profile" data-translate="load-profiles">Load</button>'}
          <button type="button" class="delete-profile" data-translate="delete-profiles">Delete</button>
        </div>
      `;
      profileElement.querySelector('.profile-name').textContent = profile.name;
      profileElement.querySelector('.profile-date').textContent = new Date(profile.dateCreated).toLocaleDateString();
      profileElement.querySelectorAll('button').forEach(button => {
        button.textContent = getTranslation(button.dataset.translate, button.textContent);
      });
      container.appendChild(profileElement);
    });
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

