// Keep this first check readable by engines too old to parse the launcher.
// biome-ignore lint/complexity/useArrowFunction: legacy webOS
(function () {
  var engine = navigator.userAgent.match(/Chrome\/(\d+)/);
  if ((engine && Number(engine[1]) < 68) || !window.URL || !window.Promise) {
    document.getElementById("heading").textContent = "TV update required";
    document.getElementById("message").textContent = "This app needs webOS TV 5 or later. Press Home to leave.";
    document.getElementById("form").hidden = true;
    document.getElementById("buttons").hidden = true;
    document.getElementById("footer").hidden = true;
    return;
  }
  function load(file) {
    var script = document.createElement("script");
    script.async = false;
    script.src = file;
    document.body.appendChild(script);
  }
  load("compat.js");
  load("launcher.js");
})();
