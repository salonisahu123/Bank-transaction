// const mongoose = require("mongoose")



// function connectToDB() {

//     mongoose.connect(process.env.MONGO_URI)
//         .then(() => {
//             console.log("server is connected to DB")
//         })
//         .catch(err => {
//             console.log("Error connecting to DB")
//             process.exit(1)
//         })

// }


// module.exports = connectToDB
const mongoose = require("mongoose");

function connectToDB() {
    mongoose.connect(process.env.MONGO_URI)
        .then(() => {
            console.log("MongoDB connected successfully");
        })
        .catch((err) => {
            console.error("MongoDB connection error:", err.message);
            console.error(err);
            process.exit(1);
        });
}

module.exports = connectToDB;