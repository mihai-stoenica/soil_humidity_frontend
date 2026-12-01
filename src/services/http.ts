let onUnauthorized: () => void = () => {};

export const setupInterceptor = (callback: () => void) => {
  onUnauthorized = callback;
};

const fetchData = async (
  url: string,
  method: "POST" | "GET" | "PUT" | "PATCH" | "DELETE",
  body?: object,
) => {
  const response = await fetch(url, {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("accessToken") || ""}`,
    },
    body:
      method !== "GET" && method !== "DELETE" && body
        ? JSON.stringify(body)
        : undefined,
  });

  if (response.status === 401) {
    onUnauthorized();

    return {
      isError: true,
      code: 401,
      message: "Unauthorized",
    };
  }

  if (response.status === 204) {
    return {
      isError: false,
      code: response.status,
    };
  }
  if (response.status >= 400) {
    let message = response.statusText || "Request failed";
    try {
      const errorData = await response.json();
      if (typeof errorData?.message === "string" && errorData.message.trim()) {
        message = errorData.message;
      }
    } catch {
      // Fall back to statusText if the error response is not valid JSON
    }
    return {
      isError: true,
      code: response.status,
      message,
    };
  }

  const contentType = response.headers.get("content-type") ?? "";
  let data;
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
  }

  return {
    isError: false,
    code: response.status,
    data,
  };
};

export const get = async (url: string) => {
  return await fetchData(url, "GET");
};

export const post = async (url: string, body: object) => {
  return await fetchData(url, "POST", body);
};

export const put = async (url: string, body: object) => {
  return await fetchData(url, "PUT", body);
};

export const patch = async (url: string, body: object) => {
  return await fetchData(url, "PATCH", body);
};

export const del = async (url: string) => {
  return await fetchData(url, "DELETE");
};
