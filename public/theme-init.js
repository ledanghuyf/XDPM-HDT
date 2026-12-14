try {
  const savedTheme = localStorage.getItem("unilib_theme");
  document.documentElement.dataset.theme =
    savedTheme === "dark" ? "dark" : "light";
} catch {}
