(function () {
  "use strict";

  const { targetFields, setores } = window.APP_DATA;

  const modeInputs = document.querySelectorAll('input[name="base-mode"]');
  const fileInput = document.getElementById("file-input");
  const browseBtn = document.getElementById("browse-btn");
  const dropzone = document.getElementById("dropzone");
  const fileInfo = document.getElementById("file-info");
  const stepMap = document.getElementById("step-map");
  const stepPreview = document.getElementById("step-preview");
  const stepProcess = document.getElementById("step-process");
  const mapRows = document.getElementById("map-rows");
  const customColumns = document.getElementById("custom-columns");
  const addCustomColumnBtn = document.getElementById("add-custom-column");
  const includeLabel = document.getElementById("include-label");
  const labelField = document.getElementById("label-field");
  const labelText = document.getElementById("label-text");
  const previewBtn = document.getElementById("preview-btn");
  const previewArea = document.getElementById("preview-area");
  const processBtn = document.getElementById("process-btn");
  const messageEl = document.getElementById("message");

  let state = { fileId: null, columns: [], mode: getSelectedMode() };

  includeLabel.addEventListener("change", () => {
    labelField.classList.toggle("hidden", !includeLabel.checked);
    labelText.disabled = !includeLabel.checked;
    resetPreview();
    if (includeLabel.checked) labelText.focus();
  });
  labelText.addEventListener("input", resetPreview);

  addCustomColumnBtn.addEventListener("click", () => addCustomColumnRow());

  modeInputs.forEach((input) => {
    input.addEventListener("change", () => {
      state.mode = getSelectedMode();
      clearMessage();
      resetPreview();
      if (state.fileId) {
        prepareFlowAfterUpload();
      }
    });
  });

  // ---------- Mensagens ----------
  function showMessage(text, type) {
    messageEl.textContent = text;
    messageEl.className = "message " + type;
    messageEl.classList.remove("hidden");
  }
  function clearMessage() {
    messageEl.classList.add("hidden");
  }

  // ---------- Upload ----------
  browseBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    if (fileInput.files.length) uploadFile(fileInput.files[0]);
  });

  ["dragenter", "dragover"].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    })
  );
  ["dragleave", "drop"].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
    })
  );
  dropzone.addEventListener("drop", (e) => {
    if (e.dataTransfer.files.length) uploadFile(e.dataTransfer.files[0]);
  });

  async function uploadFile(file) {
    clearMessage();
    const formData = new FormData();
    formData.append("file", file);

    fileInfo.classList.remove("hidden");
    fileInfo.textContent = "Enviando " + file.name + "…";

    try {
      const res = await fetch("/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro no envio.");

      state.fileId = data.file_id;
      state.columns = data.columns;
      state.mode = getSelectedMode();
      fileInfo.innerHTML =
        "✓ <strong>" + escapeHtml(data.filename) + "</strong> — " +
        data.columns.length + " colunas, " + data.row_count + " linhas.";
      prepareFlowAfterUpload();
    } catch (err) {
      fileInfo.classList.add("hidden");
      showMessage(err.message, "error");
    }
  }

  // ---------- Mapeamento ----------
  function prepareFlowAfterUpload() {
    const isHubspot = state.mode === "hubspot";
    stepMap.classList.remove("hidden");
    stepMap.classList.toggle("hubspot-mode", isHubspot);
    if (isHubspot) {
      mapRows.innerHTML = "";
      customColumns.innerHTML = "";
    } else {
      buildMapping();
    }
    stepPreview.classList.remove("hidden");
    stepProcess.classList.remove("hidden");
    resetPreview();
  }

  function buildMapping() {
    mapRows.innerHTML = "";
    customColumns.innerHTML = "";
    targetFields.forEach((field) => {
      const row = document.createElement("div");
      row.className = "map-row";

      const label = document.createElement("div");
      label.className = "field-label";
      label.innerHTML =
        escapeHtml(field.label) +
        (field.required ? '<span class="req">*</span>' : "");

      const select = document.createElement("select");
      select.dataset.key = field.key;
      select.dataset.type = field.type;

      if (field.type === "setor") {
        // Lista fixa de setores (valor gravado = value).
        select.appendChild(makeOption("", "Selecione o setor"));
        setores.forEach((s) =>
          select.appendChild(makeOption(s.value, s.label))
        );
        select.addEventListener("change", () => toggleOtherSectorInput(row, select));
      } else {
        // Colunas do arquivo enviado.
        select.appendChild(makeOption("", "Selecione uma coluna"));
        state.columns.forEach((col) =>
          select.appendChild(makeOption(col, col))
        );
        autoSelect(select, field);
      }

      select.addEventListener("change", () => {
        select.classList.remove("invalid");
        resetPreview();
      });

      row.appendChild(label);
      row.appendChild(select);
      if (field.type === "setor") {
        const otherInput = document.createElement("input");
        otherInput.type = "text";
        otherInput.className = "other-sector-input hidden";
        otherInput.dataset.key = "setor_outros";
        otherInput.placeholder = "Digite o nome do setor";
        otherInput.maxLength = 80;
        otherInput.addEventListener("input", () => {
          otherInput.classList.remove("invalid");
          resetPreview();
        });
        row.appendChild(otherInput);
      }
      mapRows.appendChild(row);
    });
  }

  function addCustomColumnRow() {
    const row = document.createElement("div");
    row.className = "custom-column-row";
    const source = document.createElement("select");
    source.className = "custom-source";
    source.appendChild(makeOption("", "Coluna do arquivo"));
    state.columns.forEach((column) => source.appendChild(makeOption(column, column)));
    const name = document.createElement("input");
    name.type = "text";
    name.className = "custom-name";
    name.placeholder = "Nome desejado na saída";
    name.maxLength = 100;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-column-btn";
    remove.textContent = "Remover";
    remove.addEventListener("click", () => { row.remove(); resetPreview(); });
    [source, name].forEach((element) => element.addEventListener("input", resetPreview));
    row.append(source, name, remove);
    customColumns.appendChild(row);
  }

  function toggleOtherSectorInput(row, select) {
    const input = row.querySelector('input[data-key="setor_outros"]');
    if (!input) return;
    const show = select.value === "OUTROS";
    input.classList.toggle("hidden", !show);
    if (!show) {
      input.value = "";
      input.classList.remove("invalid");
    }
  }

  // Tenta pré-selecionar uma coluna com nome parecido com o campo.
  function autoSelect(select, field) {
    const hints = {
      nome_completo: ["nome completo", "nome", "name", "full name"],
      whatsapp: ["whatsapp", "whats", "celular", "telefone", "fone", "mobile", "phone"],
      curso: ["curso", "course"],
      email: ["e-mail", "email", "mail"],
    };
    const candidates = hints[field.key] || [];
    const match = state.columns.find((col) => {
      const c = col.toLowerCase().trim();
      return candidates.some((h) => c === h || c.includes(h));
    });
    if (match) select.value = match;
  }

  function makeOption(value, text) {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = text;
    return opt;
  }

  function getSelectedMode() {
    const selected = document.querySelector('input[name="base-mode"]:checked');
    return selected ? selected.value : "hubspot";
  }

  function getPayload() {
    const etiqueta = includeLabel.checked && labelText.value.trim() ? labelText.value : "";
    if (state.mode === "hubspot") {
      return { valid: true, payload: { file_id: state.fileId, mode: "hubspot", mapping: {}, setor: "COMERCIAL", setor_outros: "", etiqueta } };
    }

    const selects = mapRows.querySelectorAll("select");
    const mapping = {};
    let setor = "";
    let setorOutros = "";
    let valid = true;

    selects.forEach((sel) => {
      const key = sel.dataset.key;
      const isSetor = sel.dataset.type === "setor";
      const field = targetFields.find((f) => f.key === key);

      if (isSetor) {
        setor = sel.value;
        if (field.required && !setor) {
          sel.classList.add("invalid");
          valid = false;
        }
        if (setor === "OUTROS") {
          const otherInput = sel.closest(".map-row").querySelector('input[data-key="setor_outros"]');
          setorOutros = otherInput ? otherInput.value.trim() : "";
          if (!setorOutros) {
            if (otherInput) otherInput.classList.add("invalid");
            valid = false;
          }
        }
      } else {
        if (sel.value) mapping[key] = sel.value;
        if (field.required && !sel.value) {
          sel.classList.add("invalid");
          valid = false;
        }
      }
    });

    const custom = [];
    const reserved = ["Nome", "Sobrenome", "Whatsapp", "Setor", "curso_aluno", "E-mail", "name", "email", "phone_number", "labels", "curso", "setor"];
    customColumns.querySelectorAll(".custom-column-row").forEach((row) => {
      const source = row.querySelector(".custom-source");
      const name = row.querySelector(".custom-name");
      source.classList.remove("invalid");
      name.classList.remove("invalid");
      if (!source.value || !name.value.trim() || reserved.includes(name.value.trim())) {
        if (!source.value) source.classList.add("invalid");
        if (!name.value.trim() || reserved.includes(name.value.trim())) name.classList.add("invalid");
        valid = false;
      } else {
        custom.push({ source: source.value, name: name.value.trim() });
      }
    });
    const customNames = custom.map((column) => column.name);
    if (new Set(customNames).size !== customNames.length) {
      showMessage("Os nomes das colunas adicionais não podem se repetir.", "error");
      valid = false;
    }

    return { valid, payload: { file_id: state.fileId, mode: state.mode, mapping, setor, setor_outros: setorOutros, custom_columns: custom, etiqueta } };
  }

  function resetPreview() {
    if (!previewArea) return;
    previewArea.classList.add("hidden");
    previewArea.innerHTML = "";
  }

  // ---------- Pré-visualização ----------
  previewBtn.addEventListener("click", previewFile);

  async function previewFile() {
    clearMessage();
    const { valid, payload } = getPayload();
    if (!valid) {
      showMessage("Preencha todos os campos obrigatórios (*) para ver a prévia.", "error");
      return;
    }

    previewBtn.disabled = true;
    const originalLabel = previewBtn.textContent;
    previewBtn.innerHTML = '<span class="spinner dark-spinner"></span>Gerando prévia…';

    try {
      const res = await fetch("/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao gerar prévia.");
      renderPreview(data);
    } catch (err) {
      showMessage(err.message, "error");
    } finally {
      previewBtn.disabled = false;
      previewBtn.textContent = originalLabel;
    }
  }

  function renderPreview(data) {
    const rows = data.rows || [];
    const columns = data.columns || [];
    const thead = "<thead><tr>" + columns.map((c) => "<th>" + escapeHtml(c) + "</th>").join("") + "</tr></thead>";
    const tbody = "<tbody>" + rows.map((row) => {
      return "<tr>" + row.map((cell) => "<td>" + escapeHtml(cell) + "</td>").join("") + "</tr>";
    }).join("") + "</tbody>";

    previewArea.innerHTML =
      '<p class="preview-count">Prévia de até 10 linhas tratadas. Total no arquivo: ' +
      Number(data.total_rows || 0).toLocaleString("pt-BR") +
      " linhas.</p>" +
      '<div class="preview-table-wrap"><table class="preview-table">' + thead + tbody + "</table></div>";
    previewArea.classList.remove("hidden");
  }

  // ---------- Processamento ----------
  processBtn.addEventListener("click", processFile);

  async function processFile() {
    clearMessage();
    const { valid, payload } = getPayload();
    if (!valid) {
      showMessage("Preencha todos os campos obrigatórios (*).", "error");
      return;
    }

    processBtn.disabled = true;
    const originalLabel = processBtn.textContent;
    processBtn.innerHTML = '<span class="spinner"></span>Processando…';

    try {
      const res = await fetch("/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erro ao processar.");
      }

      const blob = await res.blob();
      downloadBlob(blob, "planilha_tratada.csv");
      showMessage("Planilha tratada gerada com sucesso! O download foi iniciado.", "success");
    } catch (err) {
      showMessage(err.message, "error");
    } finally {
      processBtn.disabled = false;
      processBtn.textContent = originalLabel;
    }
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }
})();
