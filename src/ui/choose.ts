/** Asks for files without a field on the page. Call it from a click. */
export function chooseFiles(accept: string, take: (files: File[]) => void, multiple = false): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  input.multiple = multiple;
  input.hidden = true;
  const done = () => input.remove();
  input.addEventListener("change", () => {
    if (input.files?.length) take([...input.files]);
    done();
  });
  input.addEventListener("cancel", done);
  document.body.append(input);
  input.click();
}
export const pictureTypes = ".png,.jpg,.jpeg,.webp,.avif,.gif,.bmp";
