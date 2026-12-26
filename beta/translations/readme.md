## Social Stream Ninja now has translations..

Choose **Eesti** in the menu’s language selector to use Estonian. Reopen the menu to apply the language change. Estonian uses `et` for interface translations and `et-EE` for speech providers that support it. Changing the interface language does not select a TTS voice; choose a matching voice in the [speech settings](../docs/tts-setup-guide.html).

woo !
![image](https://github.com/steveseguin/social_stream/assets/2575698/5f5b3f89-e58c-44f4-9b09-8b798fff4c30)

### To add a new language
To add a new language, copy `blank.json` and give it an appropriate name.

Update the translation file as desired, and then either submit the file here as a git pull request, send it to Steve on Discord (discord.socialstream.ninja), or email it to steve at steve@seguin.email.

Once added, inside the popup.html file, the file name needs to be added to the list of available languages. Steve can do this, or feel free to add it as a pull request.

### Modify an existing translation

Improve or add a translation for an existing language by just editing the file. You can do so here on GitHub, or download and edit locally; send changes to Steve or commit to GitHub. Ensure that it's still JSON-friendly once you finish your edits.

![image](https://github.com/steveseguin/social_stream/assets/2575698/47306dba-655d-4c9c-86f8-0cdb284fb3a2)


### Adding new translation fields

The process.js file is used to automatically re-update the translation files with new fields that might not already be added. This is generally done by Steve on request or after a major update.

You can also add the new fields automatically, but it can be a bit tricky with certain fields.

### Future updates / TO DO

The menu popup is currently being translated, as well as some donation fields sourced from Twitch, YouTube, and a few other sites.

Translations for the index/dock/tts will be coming at some point. 
