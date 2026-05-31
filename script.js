const API_BASE_URL = "https://api.green-api.com";

const elements = {
  idInstance: document.querySelector("#idInstance"),
  apiTokenInstance: document.querySelector("#apiTokenInstance"),
  messageChatId: document.querySelector("#messageChatId"),
  messageText: document.querySelector("#messageText"),
  fileChatId: document.querySelector("#fileChatId"),
  urlFile: document.querySelector("#urlFile"),
  fileName: document.querySelector("#fileName"),
  caption: document.querySelector("#caption"),
  responseOutput: document.querySelector("#responseOutput"),
  buttons: Array.from(document.querySelectorAll("[data-method]")),
};

const methodLabels = {
  getSettings: "getSettings",
  getStateInstance: "getStateInstance",
  sendMessage: "sendMessage",
  sendFileByUrl: "sendFileByUrl",
};

elements.buttons.forEach((button) => {
  button.addEventListener("click", () => handleMethodClick(button.dataset.method, button));
});

async function handleMethodClick(method, activeButton) {
  clearFieldErrors();

  const credentials = getCredentials();
  const validationError = validateRequest(method, credentials);

  if (validationError) {
    showJson({
      ok: false,
      type: "validation_error",
      method,
      message: validationError.message,
      fields: validationError.fields,
    });
    markInvalidFields(validationError.fields);
    return;
  }

  setLoading(activeButton, true);

  try {
    const result = await callGreenApi(method, credentials, getRequestBody(method));
    showJson(result);
  } catch (error) {
    showJson(normalizeUnexpectedError(error, method));
  } finally {
    setLoading(activeButton, false);
  }
}

function getCredentials() {
  return {
    idInstance: elements.idInstance.value.trim(),
    apiTokenInstance: elements.apiTokenInstance.value.trim(),
  };
}

function getRequestBody(method) {
  if (method === "sendMessage") {
    return {
      chatId: elements.messageChatId.value.trim(),
      message: elements.messageText.value.trim(),
    };
  }

  if (method === "sendFileByUrl") {
    const body = {
      chatId: elements.fileChatId.value.trim(),
      urlFile: elements.urlFile.value.trim(),
      fileName: elements.fileName.value.trim(),
    };
    const caption = elements.caption.value.trim();

    if (caption) {
      body.caption = caption;
    }

    return body;
  }

  return undefined;
}

function validateRequest(method, credentials) {
  const fields = [];

  if (!credentials.idInstance) {
    fields.push("idInstance");
  }

  if (!credentials.apiTokenInstance) {
    fields.push("apiTokenInstance");
  }

  if (method === "sendMessage") {
    if (!elements.messageChatId.value.trim()) {
      fields.push("messageChatId");
    }

    if (!elements.messageText.value.trim()) {
      fields.push("messageText");
    }
  }

  if (method === "sendFileByUrl") {
    if (!elements.fileChatId.value.trim()) {
      fields.push("fileChatId");
    }

    if (!elements.urlFile.value.trim()) {
      fields.push("urlFile");
    }

    if (!elements.fileName.value.trim()) {
      fields.push("fileName");
    }
  }

  if (fields.length === 0) {
    return null;
  }

  return {
    message: "Fill in all required fields before sending the request.",
    fields,
  };
}

async function callGreenApi(method, credentials, body) {
  const url = buildMethodUrl(credentials, method);
  const options = {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  };

  const response = await fetch(url, options);
  const payload = await parseResponsePayload(response);

  if (!response.ok) {
    return {
      ok: false,
      method,
      status: response.status,
      statusText: response.statusText,
      data: payload,
    };
  }

  return {
    ok: true,
    method,
    status: response.status,
    data: payload,
  };
}

function buildMethodUrl(credentials, method) {
  const idInstance = encodeURIComponent(credentials.idInstance);
  const token = encodeURIComponent(credentials.apiTokenInstance);

  return `${API_BASE_URL}/waInstance${idInstance}/${method}/${token}`;
}

async function parseResponsePayload(response) {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function normalizeUnexpectedError(error, method) {
  return {
    ok: false,
    type: "fetch_error",
    method,
    message: error instanceof Error ? error.message : "Unknown request error",
  };
}

function showJson(data) {
  elements.responseOutput.value = JSON.stringify(data, null, 2);
}

function setLoading(activeButton, isLoading) {
  elements.buttons.forEach((button) => {
    button.disabled = isLoading;
  });

  if (isLoading) {
    activeButton.dataset.originalText = activeButton.textContent;
    activeButton.textContent = "Loading...";
    return;
  }

  elements.buttons.forEach((button) => {
    button.textContent = button.dataset.originalText || methodLabels[button.dataset.method];
    delete button.dataset.originalText;
  });
}

function clearFieldErrors() {
  Object.values(elements).forEach((element) => {
    if (element instanceof HTMLElement) {
      element.classList.remove("has-error");
    }
  });
}

function markInvalidFields(fields) {
  fields.forEach((fieldName) => {
    const field = elements[fieldName];

    if (field) {
      field.classList.add("has-error");
    }
  });
}
