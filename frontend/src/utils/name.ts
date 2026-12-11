export function professionalName(name?: string): { title: "Dr." | "Dra."; firstName: string } {
  const normalized = (name ?? "")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return { title: "Dr.", firstName: "" };

  const parts = normalized.split(" ");
  const explicitTitle = parts[0].toLowerCase().replace(".", "");
  const hasExplicitTitle = ["dr", "dra", "doutor", "doutora"].includes(explicitTitle);
  const title = explicitTitle === "dra" || explicitTitle === "doutora"
    ? "Dra."
    : explicitTitle === "dr" || explicitTitle === "doutor"
      ? "Dr."
      : undefined;

  const nameWithoutTitle = hasExplicitTitle ? parts.slice(1).join(" ") : normalized;
  const firstName = nameWithoutTitle.split(" ")[0] || "";
  const inferredTitle = inferProfessionalTitle(firstName);

  return {
    title: title ?? inferredTitle,
    firstName,
  };
}

function inferProfessionalTitle(firstName: string): "Dr." | "Dra." {
  const normalized = firstName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const femaleNames = new Set([
    "ada", "alice", "alicia", "aline", "ana", "andrea", "angela", "beatriz",
    "bia", "bianca", "bruna", "camila", "carla", "carmen", "caroline",
    "cecília", "celia", "claudia", "cristina", "daniela", "deborah",
    "denise", "diana", "eduarda", "eliana", "elisa", "eliane", "fabiana",
    "fernanda", "flavia", "gabriela", "geovana", "giovana", "helena",
    "heloisa", "ines", "isabel", "isabela", "janaina", "julia", "juliana",
    "larissa", "leticia", "livia", "luana", "luciana", "luisa", "luiza",
    "maria", "mariana", "marina", "marcia", "marta", "monica", "natalia",
    "patricia", "paula", "priscila", "rafaela", "renata", "rita",
    "roberta", "sabrina", "samara", "simone", "tania", "tereza",
    "vanessa", "veronica", "victoria", "vitoria",
  ]);

  if (femaleNames.has(normalized) || /(?:a|y)$/.test(normalized)) return "Dra.";
  return "Dr.";
}
