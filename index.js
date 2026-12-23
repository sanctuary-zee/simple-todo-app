(function () {
  var KEY = "todo-app-data-v1";
  var data = load();
  var dragFrom = null;
  var $ = function (id) { return document.getElementById(id); };

  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.nodes) return d;
    } catch (e) {}
    return { nextId: 1, selected: null, nodes: [] };
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(data)); }
  function uid() { return data.nextId++; }
  function find(id) {
    for (var i = 0; i < data.nodes.length; i++) if (data.nodes[i].id === id) return data.nodes[i];
    return null;
  }
  function children(pid) {
    return data.nodes.filter(function (n) { return n.parent === pid; });
  }
  function descendants(id) {
    var out = [];
    children(id).forEach(function (c) { out.push(c.id); out = out.concat(descendants(c.id)); });
    return out;
  }
  function openCount(id) {
    var ids = [id].concat(descendants(id));
    var c = 0;
    data.nodes.forEach(function (n) {
      if (ids.indexOf(n.id) > -1) c += n.todos.filter(function (t) { return !t.done; }).length;
    });
    return c;
  }

  /* In-page dialog (replaces prompt / confirm) */
  var dialogHandler = null;
  function openDialog(opts) {
    $("modal-title").textContent = opts.title;
    $("modal-message").textContent = opts.message || "";
    $("modal-message").style.display = opts.message ? "block" : "none";
    var inp = $("modal-input");
    inp.style.display = opts.input ? "block" : "none";
    inp.value = opts.value || "";
    $("modal-ok").textContent = opts.okLabel || "OK";
    $("modal-ok").className = opts.danger ? "danger-solid" : "primary";
    dialogHandler = opts.onOk;
    $("modal").classList.remove("hidden");
    if (opts.input) { inp.focus(); inp.select(); } else { $("modal-ok").focus(); }
  }
  function closeDialog() {
    $("modal").classList.add("hidden");
    dialogHandler = null;
  }
  $("modal-box").onsubmit = function (e) {
    e.preventDefault();
    var h = dialogHandler;
    var v = $("modal-input").value.trim();
    if ($("modal-input").style.display !== "none" && !v) { $("modal-input").focus(); return; }
    closeDialog();
    if (h) h(v);
  };
  $("modal-cancel").onclick = closeDialog;
  $("modal").onclick = function (e) { if (e.target === $("modal")) closeDialog(); };
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !$("modal").classList.contains("hidden")) closeDialog();
  });

  function renderTree(parent, ul) {
    children(parent).forEach(function (n) {
      var li = document.createElement("li");
      var row = document.createElement("div");
      row.className = "node" + (n.id === data.selected ? " selected" : "");
      var kids = children(n.id).length > 0;
      var tg = document.createElement("span");
      tg.className = "toggle";
      tg.textContent = kids ? (n.collapsed ? "+" : "-") : "";
      tg.onclick = function (e) { e.stopPropagation(); n.collapsed = !n.collapsed; save(); render(); };
      var nm = document.createElement("span");
      nm.className = "name";
      nm.textContent = n.name;
      var bd = document.createElement("span");
      bd.className = "badge";
      bd.textContent = openCount(n.id);
      row.append(tg, nm, bd);
      row.onclick = function () { data.selected = n.id; save(); render(); };
      li.appendChild(row);
      if (kids && !n.collapsed) {
        var sub = document.createElement("ul");
        renderTree(n.id, sub);
        li.appendChild(sub);
      }
      ul.appendChild(li);
    });
  }

  function renderContent() {
    var n = find(data.selected);
    var input = $("todo-input"), btn = $("todo-form").querySelector("button");
    var list = $("todos");
    list.innerHTML = "";
    input.disabled = btn.disabled = !n;
    if (!n) { $("title").textContent = "Select a Project"; $("count").textContent = ""; return; }
    $("title").textContent = n.name;
    n.todos.forEach(function (t) {
      var li = document.createElement("li");
      if (t.done) li.className = "done";
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = t.done;
      cb.onchange = function () { t.done = cb.checked; save(); render(); };
      var tx = document.createElement("span");
      tx.className = "text";
      tx.textContent = t.text;
      var del = document.createElement("button");
      del.textContent = "Delete";
      del.className = "danger small";
      del.onclick = function () {
        n.todos = n.todos.filter(function (x) { return x !== t; });
        save(); render();
      };
      li.append(cb, tx, del);
      li.draggable = true;
      li.ondragstart = function (e) {
        dragFrom = n.todos.indexOf(t);
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(dragFrom));
      };
      li.ondragover = function (e) {
        if (dragFrom !== null) e.preventDefault();
      };
      li.ondrop = function (e) {
        e.preventDefault();
        var to = n.todos.indexOf(t);
        if (dragFrom === null || dragFrom === to) { dragFrom = null; return; }
        var moved = n.todos.splice(dragFrom, 1)[0];
        n.todos.splice(to, 0, moved);
        dragFrom = null;
        save(); render();
      };
      li.ondragend = function () { dragFrom = null; };
      list.appendChild(li);
    });
    var done = n.todos.filter(function (t) { return t.done; }).length;
    $("count").textContent = (n.todos.length - done) + " open, " + done + " done";
  }

  function render() {
    var t = $("tree");
    t.innerHTML = "";
    renderTree(null, t);
    var has = !!find(data.selected);
    $("add-child").disabled = $("rename").disabled = $("delete-node").disabled = !has;
    renderContent();
  }

  function addNode(parent) {
    var p = parent ? find(parent) : null;
    openDialog({
      title: p ? "New Sub-Project in " + p.name : "New Project",
      input: true,
      okLabel: "Create",
      onOk: function (name) {
        var n = { id: uid(), name: name, parent: parent, todos: [], collapsed: false };
        data.nodes.push(n);
        if (p) p.collapsed = false;
        data.selected = n.id;
        save(); render();
      }
    });
  }

  $("add-root").onclick = function () { addNode(null); };
  $("add-child").onclick = function () { if (data.selected) addNode(data.selected); };
  $("rename").onclick = function () {
    var n = find(data.selected);
    if (!n) return;
    openDialog({
      title: "Rename Project",
      input: true,
      value: n.name,
      okLabel: "Save",
      onOk: function (name) { n.name = name; save(); render(); }
    });
  };
  $("delete-node").onclick = function () {
    var n = find(data.selected);
    if (!n) return;
    var ids = [n.id].concat(descendants(n.id));
    openDialog({
      title: "Delete Project",
      message: 'Delete "' + n.name + '" and everything inside it? This cannot be undone.',
      okLabel: "Delete",
      danger: true,
      onOk: function () {
        data.nodes = data.nodes.filter(function (x) { return ids.indexOf(x.id) === -1; });
        data.selected = n.parent && find(n.parent) ? n.parent : null;
        save(); render();
      }
    });
  };
  $("todo-form").onsubmit = function (e) {
    e.preventDefault();
    var n = find(data.selected), v = $("todo-input").value.trim();
    if (!n || !v) return;
    n.todos.push({ text: v, done: false });
    $("todo-input").value = "";
    save(); render();
    $("todo-input").focus();
  };

  render();
})();
