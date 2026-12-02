// Moondew Garden: the screenshot scenes behind ?shot=.
// Each scene is a real world state built by demoWorld (the same rules a
// player reaches), with one small staging touch: the watering scene holds
// the can over a thirsty bed, the harvest scene leaves the mouse over a
// ripe Lunabloom, and the cover shows the garden at its fullest.

export function stageShot(name, world) {
  if (name === 'water') {
    // The can pours on the thirsty Night Sage in bed 2.
    world.wateringPlot = 1;
    return;
  }
  if (name === 'harvest') {
    // The ripe Lunabloom in bed 9 is the prize of the frame.
    world.hoverPlot = 8;
    return;
  }
  if (name === 'cover' || name === 'play') {
    world.wateringPlot = -1;
    return;
  }
  if (name === 'end') {
    world.over = true;
    return;
  }
  // 'start' and anything else: the fresh season as demoWorld built it.
}
