require('dotenv').config();
const express = require('express');
var cors = require('cors');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const app = express();
const port = process.env.PORT || 3000;

//middle ware
app.use(cookieParser()); 
app.use(cors({
  origin: "https://service-crostata-1154b7.netlify.app",
  credentials: true
}));
app.use(express.json());

const verify = (req, res, next) => {
  const token = req?.cookies?.token;

  if (!token) {
    return res.status(401).send({ message: "unauthorized" });
  }

  jwt.verify(token, process.env.JWT_SECRET, (error, decoded) => {
    if (error) {
      return res.status(401).send({ message: "unauthorized" });
    }
    req.decoded = decoded;
    next();
  })

}

const emailVerify = (req, res, next) => {
  if (req.params.email !== req.decoded.email) {
    return res.status(403).send({ message: "forbidden access" });
  }
  next();
}




const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.rodv5np.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;


// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    //await client.connect();

    const servicesCollection = client.db('servicesdb').collection('services');
    const reviewsCollection = client.db('servicesdb').collection('reviews');
    const partnersCollection = client.db('servicesdb').collection('partners');

    //jwt

    app.post('/jwt', async (req, res) => {
      const userData = req.body;
      const token = jwt.sign(userData, process.env.JWT_SECRET, { expiresIn: '1h' });
      res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
      })
      res.send({ successfully: true });
    })

    app.get('/services', async (req, res) => {
      const limit = req.query.limit;
      const cursor = servicesCollection.find();
      if (limit) {
        cursor.limit(+ limit);
      }
      const result = await cursor.toArray();
      res.send(result);
    })

    app.get('/highPrice', async (req, res) => {
      const limit = req.query.limit;
      const cursor = servicesCollection.find().sort({ price: -1 });
      const result = await cursor.toArray();
      res.send(result);
    })

    app.get('/lowPrice', async (req, res) => {
      const limit = req.query.limit;
      const cursor = servicesCollection.find().sort({ price: +1 });
      const result = await cursor.toArray();
      res.send(result);
    })

    app.get('/services/myServices/:email', verify, async (req, res) => {
      const email = req.params.email;
      const query = { user_email: email };
      const result = await servicesCollection.find(query).toArray();
      res.send(result);
    })

    app.get('/services/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await servicesCollection.findOne(query);
      res.send(result);
    })

    app.post('/services', async (req, res) => {
      const newService = req.body;
      const result = await servicesCollection.insertOne(newService);
      res.send(result);
    })

    app.put('/services/:id', async (req, res) => {
      const id = req.params.id;
      const filter = { _id: new ObjectId(id) };
      const service = req.body;
      const updateDoc = {
        $set: service
      }

      const options = { upsert: true };
      const result = await servicesCollection.updateOne(filter, updateDoc, options);
      res.send(result);
    })

    app.delete('/services/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await servicesCollection.deleteOne(query);
      res.send(result);
    })

    //Review part
    app.get('/reviews', async (req, res) => {
      const id = req.query.id;
      let query = {};

      if (id) {
        query = { service_id: id };
      }
      const cursor = reviewsCollection.find(query);
      const result = await cursor.toArray();
      res.send(result);
    })

    app.get('/reviews/limit/:number', async (req, res) => {
      const num = +req.params.number;
      const result = await reviewsCollection.find().limit(num).toArray();
      res.send(result);

    })

    app.get('/reviews/reviewId/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await reviewsCollection.findOne(query);
      res.send(result);
    })

    app.get('/reviews/:email', verify, async (req, res) => {
      const email = req.params.email;
      const query = { email };
      const result = await reviewsCollection.find(query).toArray();
      for (const review of result) {
        const serviceId = review.service_id;
        const serviceQuery = { _id: new ObjectId(serviceId) };
        const service = await servicesCollection.findOne(serviceQuery);
        review.serviceTitle = service.service_title;
      }
      res.send(result);
    })

    app.post("/reviews", async (req, res) => {
      const newReview = req.body;
      const result = await reviewsCollection.insertOne(newReview);
      res.send(result);
    })

    app.put('/reviews/:id', async (req, res) => {
      const id = req.params.id;
      const filter = { _id: new ObjectId(id) };
      const review = req.body;
      const updateDoc = {
        $set: review
      }
      const options = { upsert: true };
      const result = await reviewsCollection.updateOne(filter, updateDoc, options);
      res.send(result);
    })

    app.delete('/reviews/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await reviewsCollection.deleteOne(query);
      res.send(result);
    })

    //partners
    app.get('/partners', async (req, res) => {
      const cursor = partnersCollection.find();
      const result = await cursor.toArray();
      res.send(result);
    })


    // Send a ping to confirm a successful connection
    //await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {

  }
}
run().catch(console.dir);


app.get('/', (req, res) => {
  res.send('Hello World!')
})

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`)
})
