const economy = require('../src/index.js');
async function init(){
    console.log(economy.version)
    console.log(await economy.createGuild("1212"))
    console.log(await economy.createUserGuild("123456789", "1212", {
        balance: 100,
        bank: 100,
    }))
    console.log((await economy.obtainDataUser("123456789", "123456789")).balance)

    console.log((await economy.addMoneyUserGuild("123456789", "123456789", 1, "money")).balance)
    console.log((await economy.removeMoneyUserGuild("123456789", "123456789", 1, "money")).balance)
    
}

init()