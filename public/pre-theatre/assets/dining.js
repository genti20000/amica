const plates = document.querySelectorAll('.plates figure');
const controls = document.querySelector('.plate-controls');
let currentPlate = 0;
controls.hidden = false;
controls.querySelectorAll('button').forEach((button, index) => {
  button.addEventListener('click', () => {
    plates[currentPlate].hidden = true;
    currentPlate = (currentPlate + (index ? 1 : -1) + plates.length) % plates.length;
    plates[currentPlate].hidden = false;
  });
});

function showMenuSection() {
  const target = document.getElementById(location.hash.slice(1));
  const book = target?.closest('details.menu-book');
  if (book) {
    book.open = true;
    target.scrollIntoView();
  }
}
window.addEventListener('hashchange', showMenuSection);
showMenuSection();
