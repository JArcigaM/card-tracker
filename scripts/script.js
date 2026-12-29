const csvInput = document.getElementById("csvInput");
const searchInput = document.getElementById("searchInput");
const errorMessage = document.getElementById("errorMessage");
const cardImage = document.getElementById("cardImage");
const cardImageBack = document.getElementById("cardImageBack");
const loadButton = document.getElementById("loadButton");
const batchSize = 75;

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
                return;``
            }                                            
            for (let column of requiredColumns){                                       // Check that every required column is in that list
                if (!columns.includes(column)) {                    
                    showError("Could not find header: " + column);            // If incorrect headers display error message
                    return; 
                } 
            }
            try {
                localStorage.setItem("cards", JSON.stringify(results.data));               //If everything passed: Save to local storage, show the cards
            } catch (error) {
                showError("Your collection is too big to save in this browser");
                console.log(error);
                return;
            }
            showCards(results.data);
            
        } 
    });
});

// Shows each card from the CSV as its own div inside #cardList
function showCards(cards) {
    const cardList = document.getElementById("cardList");
    const cardData = JSON.parse(localStorage.getItem("collectionData"));
    cardList.innerHTML = "";
    let savedCards = {};
    if (cardData !== null) {
        savedCards = cardData.cards;
    }

    cards.forEach(function (card) {
        const cardLi = document.createElement("li");
        cardLi.className = "card";
        const cardImgFront = document.createElement("img"); 
        const cardImageBack = document.createElement("img"); 
        const savedCard = savedCards[card["Scryfall ID"]];
        const cardDescription = document.createElement("p");

        if (savedCard){
            cardImgFront.loading = "lazy";
            cardImageBack.loading = "lazy";
            cardImgFront.src = savedCard.imageFront;
            cardImgFront.alt = card.Name;
            cardList.appendChild(cardLi);
            cardLi.appendChild(cardImgFront);
            if(savedCard.imageBack){
                cardImageBack.src = savedCard.imageBack;
                cardImageBack.alt = card.Name;
                cardLi.appendChild(cardImageBack);
            }
        }
        cardList.appendChild(cardLi);
        cardDescription.textContent = card.Name + " - " + card["Set name"] + " (x" + card.Quantity + ")" + " - " + card.Rarity;
        cardLi.appendChild(cardDescription);
        cardLi.onclick = function() {
             showCardImage(card["Scryfall ID"]);
        };
    });
}

// Search functionality that filters the displayed cards based on the search input
searchInput.addEventListener("input", function () {
    const searchTerm = searchInput.value.toLowerCase();
    const cardList = document.getElementById("cardList");
    const cardItems = cardList.querySelectorAll("li");

    cardItems.forEach(function (cardDiv) {
        const cardText = cardDiv.textContent.toLowerCase();
        if (cardText.includes(searchTerm)) {
            cardDiv.style.display = "";
        } else {
            cardDiv.style.display = "none";
        }  
    });
});

// Allows the user to click on the name of a card to display it's image pulled from Scryfall's API
async function showCardImage(scryfallId) {
    try{
        clearError();
        hideCardImages();
        const response = await fetch("https://api.scryfall.com/cards/"+ scryfallId);

        if (!response.ok){
            const errorData = await response.json();
            showError(errorData.details);
            return;
        }

        const cardData = await response.json();
        if (!cardData.image_uris){
            cardImage.src = cardData.card_faces[0].image_uris.normal;
            cardImageBack.src = cardData.card_faces[1].image_uris.normal;

            cardImage.alt = cardData.card_faces[0].name;
            cardImageBack.alt = cardData.card_faces[1].name;
            
            cardImage.hidden = false;
            cardImageBack.hidden = false;
        } else{
            cardImage.src = cardData.image_uris.normal;
            cardImage.alt = cardData.name;
            cardImage.hidden = false;
        }
    } catch (error){
        showError("Couldn't reach Scryfall. Check your internet connection.");
        console.log(error);
    }
}

// Pulls Card Batches Data from Scryfall API
async function checkBatch(batchIds){
    try{
        const batch = batchIds.map(id => ({id: id}));
        const response = await fetch("https://api.scryfall.com/cards/collection", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ identifiers: batch}),
        });

        if (!response.ok){
            const errorData = await response.json();
            showError(errorData.details);
            return null;
        }
        const batchData = await response.json();
        return batchData;

    } catch (error){
        showError("Couldn't reach Scryfall. Check your internet connection.");
        console.log(error);
        return null;
    }

}

// Creates a timed delay
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// cardCollection: array of CSV rows
//    row["Scryfall ID"], row.Name, row.Quantity
//
// uniqueIds: array of plain ID strings
//    ["abc", "def", ...]
//
// savedData: scryfallData after JSON.parse
//    savedData.fetchedAt    -> when we saved it
//    savedData.cards        -> object, the keys are IDs
//    savedData.cards["abc"] -> { id, name, colors, type, cmc, price, imageFront, imageBack }
// Grabs the collections card data from Scryfall using the stored card list, checkBatch and getUniqueIds functions.
loadButton.addEventListener("click", async function () {
    clearError();
    loadButton.disabled = true;
    const oneDayMS = 24 * 60 * 60 * 1000;
    const csvCards = localStorage.getItem("cards");
    const scryfallData = localStorage.getItem("collectionData");
    
    // CSV Check
    if(csvCards === null){
        showError("Import a CSV first");
        loadButton.disabled = false;
        return;
    }

    const cardCollection = JSON.parse(csvCards);
    const uniqueIds = getUniqueIds(cardCollection);
    let cardsToKeep = {};          // saved cards we're adding onto
    let fetchedAt = Date.now();    // the time we'll save
    let idsToFetch = uniqueIds;    // fetch everything unless we find out otherwise

    if(scryfallData !== null){
        const savedData = JSON.parse(scryfallData);
        if (Date.now() - savedData.fetchedAt < oneDayMS){
            idsToFetch = uniqueIds.filter(function(id){
                return !savedData.cards[id];
            });
            if (idsToFetch.length === 0){
                console.log("Using previously saved card collection's data");
                loadButton.disabled = false;
                return;
            }
            cardsToKeep = savedData.cards;
            fetchedAt = savedData.fetchedAt;
        }
    }
    const batches = cardBatches(idsToFetch, batchSize);

    const foundCards = [];
    const notFound = [];

    let stoppedEarly = false;

    for (const batch of batches) {
        const batchData = await checkBatch(batch);

        if (batchData === null){
            stoppedEarly = true;
            showError("Scryfall stopped responding partway through. Wait a minute and try again");
            break;
        }

        for (const notFoundCard of batchData.not_found) {
            notFound.push(notFoundCard);
        }

        for (const foundCard of batchData.data) {
            foundCards.push(foundCard);
        }
        await sleep(600);
    }
    if (notFound.length >= 1 && !stoppedEarly){
        const notFoundCardNames = notFound.map(item => cardCollection.find(card => card["Scryfall ID"] === item.id).Name).join(", ");
        showError("Couldn't find these cards on Scryfall: " + notFoundCardNames);
    }
    if (!stoppedEarly){
        saveCardData(foundCards, cardsToKeep, fetchedAt);
        showCards(cardCollection);
    }
    console.log(foundCards.length);
    loadButton.disabled = false;

});

// Save collection data to localStorage.
function saveCardData(foundCards, cardsToKeep, fetchedAt){
    foundCards.forEach(function(card){
        cardsToKeep[card.id] = makeSavedCard(card);
    });
    try {
        localStorage.setItem("collectionData", JSON.stringify({fetchedAt: fetchedAt, cards: cardsToKeep}));
    } catch (error) {
        showError("Your collection is too big to save in this browser");
        console.log(error);
    }
}
function makeSavedCard(card){
    const savedCard = {id: card.id, name: card.name, colors: card.color_identity, type: card.type_line, cmc: card.cmc, price: card.prices.usd};
    if(!card.image_uris){
        savedCard.imageFront =  card.card_faces[0].image_uris.small;
        savedCard.imageBack = card.card_faces[1].image_uris.small;   
    } else{
        savedCard.imageFront = card.image_uris.small;
        savedCard.imageBack = null;
    }
    return savedCard;
}

// Takes the CSV card rows and returns an array of unique Scryfall IDs.
function getUniqueIds(cards){ 
    const uniqueCards = new Set(cards.map(card => card["Scryfall ID"]));
    const uniqueCardsArray = Array.from(uniqueCards);
    return uniqueCardsArray;
}

// Takes any array and returns an array of smaller arrays. More specifically used for spliting the inputed collection into batches.
function cardBatches(items, size){
    const batches = [];
    for (let i = 0; i < items.length; i += size){
        batches.push(items.slice(i, i + size));
    }
    return batches;
}

// Takes error message and displays it on site.
function showError(message){
    errorMessage.textContent = message;
}

// Clears previous error message
function clearError(){
    errorMessage.textContent = "";
}

// Hides previous images
function hideCardImages(){
    cardImageBack.hidden = true;
    cardImage.hidden = true;
}

// On page load, check if there are saved cards in localStorage and display them
const savedCards = localStorage.getItem("cards");
if (savedCards !== null) {
    showCards(JSON.parse(savedCards));
}
