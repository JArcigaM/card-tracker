const csvInput = document.getElementById("csvInput");
const searchInput = document.getElementById("searchInput");
const errorMessage = document.getElementById("errorMessage");
const cardImage = document.getElementById("cardImage");
const cardImageBack = document.getElementById("cardImageBack");


// When the file input changes (i.e., when a user selects a CSV file), parse the CSV and add cards to showCards function
csvInput.addEventListener("change", function (event) {
    const file = event.target.files[0];
    if (!file) return;
    Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: function (results) {
            const columns = results.meta.fields;                                       // Get the list of column names PapaParse found
            const requiredColumns = ["Name", "Set name", "Quantity", "Rarity","Scryfall ID"];
            clearError();

            if (results.data.length < 1) {                                             // Check that there's at least one card row
                showError("That file has no cards in it");                   // If there isn't enough cards then display error message
                return;
            }                                            
            for (let column of requiredColumns){                                       // Check that every required column is in that list
                if (!columns.includes(column)) {                    
                    showError("Could not find header: " + column);            // If incorrect headers display error message
                    return; 
                } 
            }
            localStorage.setItem("cards", JSON.stringify(results.data));               //If everything passed: Save to local storage, show the cards
            showCards(results.data);
        }
    });
});

// Shows each card from the CSV as its own div inside #cardList
function showCards(cards) {
    const cardList = document.getElementById("cardList");
    cardList.innerHTML = "";

    cards.forEach(function (card) {
        const cardDiv = document.createElement("div");
        cardDiv.onclick = function() {
             showCardImage(card["Scryfall ID"]);
        };
        cardDiv.textContent = card.Name + " - " + card["Set name"] + " (x" + card.Quantity + ")" + " - " + card.Rarity;
        cardList.appendChild(cardDiv);
    });
}

// Search functionality that filters the displayed cards based on the search input
searchInput.addEventListener("input", function () {
    const searchTerm = searchInput.value.toLowerCase();
    const cardList = document.getElementById("cardList");
    const cardItems = cardList.querySelectorAll("div");

    cardItems.forEach(function (cardDiv) {
        const cardText = cardDiv.textContent.toLowerCase();
        if (cardText.includes(searchTerm)) {
            cardDiv.style.display = "";
        } else {
            cardDiv.style.display = "none";
        }  
    });
});
async function showCardImage(scryfallId) {
    try{
        const response = await fetch("https://api.scryfall.com/cards/"+ scryfallId);
        clearError();
        hideCardImages();
        if (!response.ok){
            const errorData = await response.json();
            showError(errorData.details);
            return;
        }

        const cardData = await response.json();
        if (!cardData.image_uris){
            cardImage.src = cardData.card_faces[0].image_uris.normal;
            cardImageBack.src = cardData.card_faces[1].image_uris.normal;
            cardImage.hidden = false;
            cardImageBack.hidden = false;
        } else{
            cardImage.src = cardData.image_uris.normal;
            cardImage.hidden = false;
        }
    } catch (error){
        showError("Couldn't reach Scryfall. Check your internet connection.");
        console.log(error);
    }
}

function showError(message){
    errorMessage.textContent = message;
}

function clearError(){
    errorMessage.textContent = "";
}
function hideCardImages(){
    cardImageBack.hidden = true;
    cardImage.hidden = true;
}

// On page load, check if there are saved cards in localStorage and display them
const savedCards = localStorage.getItem("cards");
if (savedCards !== null) {
    showCards(JSON.parse(savedCards));
}
