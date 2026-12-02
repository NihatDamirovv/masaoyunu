export function drawTutorialFrame(
  video: HTMLVideoElement,
  context: CanvasRenderingContext2D | null,
): boolean {
  if (
    !context ||
    video.readyState < 2 ||
    video.videoWidth === 0 ||
    video.videoHeight === 0
  )
    return false;
  try {
    context.drawImage(video, 0, 0, 320, 320);
    return true;
  } catch (error) {
    if (error instanceof Error && error.name === "InvalidStateError")
      return false;
    throw error;
  }
}
