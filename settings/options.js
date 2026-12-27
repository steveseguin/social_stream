let savedStoreOptions;

function saveOptions(e) {
  e.preventDefault();
  if (globalThis.SSNStoreSession) {
	const button = document.querySelector("#savedButton");
	const id = document.querySelector("#streamID");
	const password = document.querySelector("#password");
	if (button.disabled || !savedStoreOptions || !id.value) return;
	const request = { cmd: "sidUpdated", optionsRevision: savedStoreOptions.passwordRevision };
	if (id.value !== savedStoreOptions.streamID) request.streamID = id.value;
	if (password.value !== savedStoreOptions.password) request.password = password.value;
	if (!request.streamID && !("password" in request)) {
		button.textContent = "Saved";
		return;
	}
	button.disabled = id.disabled = password.disabled = true;
	chrome.runtime.sendMessage(request, function (response) {
		if (response?.sessionLocked) return SSNStoreSession.promptForPassword();
		if (response?.sessionChanged) {
			button.textContent = "Session changed. Reopen settings";
			return;
		}
		if (chrome.runtime.lastError || !response?.streamID || response.error) {
			button.disabled = id.disabled = password.disabled = false;
			button.textContent = "Try again";
			return;
		}
		button.textContent = "Saved";
		restoreOptions();
	});
	return;
  }
  chrome.storage.sync.set({
	streamID: document.querySelector("#streamID").value,
	password: document.querySelector("#password").value,
  });
  
  chrome.runtime.sendMessage({cmd: "sidUpdated", streamID: document.querySelector("#streamID").value, password: document.querySelector("#password").value}, function (response) {});
  
  document.querySelector("#savedButton").innerHTML = "Saved";
}
function generateStreamID(){
	var text = "";
	var possible = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
	for (var i = 0; i < 10; i++){
		text += possible.charAt(Math.floor(Math.random() * possible.length));
	}
	chrome.storage.sync.set({
		streamID: text
	});
	return text;
};
function restoreOptions() {
  if (globalThis.SSNStoreSession) {
	const button = document.querySelector("#savedButton");
	const id = document.querySelector("#streamID");
	const password = document.querySelector("#password");
	button.disabled = id.disabled = password.disabled = true;
	SSNStoreSession.read().then(result => {
		if (result.sessionLocked) return SSNStoreSession.promptForPassword();
		SSNStoreSession.showReconnect(button);
		id.value = result.streamID || generateStreamID();
		password.value = result.password || "";
		savedStoreOptions = { streamID: id.value, password: password.value, passwordRevision: result.passwordRevision };
		button.disabled = id.disabled = password.disabled = false;
	}).catch(() => { button.textContent = "Reopen settings"; });
	return;
  }
  var properties = ["streamID", "password"];
  chrome.storage.sync.get(properties, function(result){
	try{
		if (result && result.streamID){
			document.querySelector("#streamID").value = result.streamID;
		} else{
			document.querySelector("#streamID").value = generateStreamID();
			chrome.storage.sync.set({
				streamID: document.querySelector("#streamID").value
			});
		}
	} catch(e){console.error(e);}
	
	try{
		if (result && result.password){
			document.querySelector("#password").value = result.password;
		} else {
			document.querySelector("#password").value = "";
			chrome.storage.sync.set({
				password: document.querySelector("#password").value
			});
		}
	} catch(e){console.error(e);}
  });

}

function editedOptions(){
	document.querySelector("#savedButton").innerHTML = "Save";
}

document.addEventListener("DOMContentLoaded", restoreOptions);
document.querySelector("form").addEventListener("submit", saveOptions);
document.querySelector("form").addEventListener("input", editedOptions);